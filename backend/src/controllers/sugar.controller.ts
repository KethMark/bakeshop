import type { Request, Response } from "express";
import { UI_MESSAGE_STREAM_HEADERS } from "ai";

import type { SugarSession } from "../middlewares/sugar-rate-limit.js";
import {
  CHAT_PHOTOS_PER_DAY,
  chatPhotosLeft,
  countChatPhotos,
} from "../services/sugar-photo.service.js";
import {
  claimReply,
  hasReply,
  openReply,
  readReply,
  replyKey,
  stopReply,
} from "../services/sugar-reply.service.js";
import { streamSugarReply } from "../services/sugar.service.js";
import { checkSugarMessages, newestPhotos } from "../validators/sugar.validator.js";

// The key of one of the caller's own replies. The browser makes up the ID, so
// it can ask for the reply even if it never heard back.
function ownReplyKey(res: Response, replyId: unknown) {
  if (typeof replyId !== "string" || !/^[0-9a-f]{32}$/.test(replyId))
    return null;
  const session = res.locals["sugarSession"] as SugarSession;
  return replyKey(session ? `user:${session.user.id}` : "guest", replyId);
}

// The session was read by limitSugar, which runs first
export async function chatWithSugar(req: Request, res: Response) {
  const session = res.locals["sugarSession"] as SugarSession;
  const role = session?.user.role === "ADMIN" ? "admin" : "customer";
  const problem = checkSugarMessages(req.body?.messages, {
    guest: !session,
  });
  if (problem) {
    res.status(problem.status).json(problem.body);
    return;
  }

  const key = ownReplyKey(res, req.body.replyId);
  // The browser sends a message again if it can't tell that it arrived. Sugar
  // must not act on it twice, so the second one gets the first one's reply.
  if (key && !(await claimReply(key))) {
    await sendSavedReply(res, key, 0);
    return;
  }

  // After the check above, so a message sent twice is only counted once
  if (session && role === "customer") {
    const photosLeft = await countChatPhotos(
      session.user.id,
      newestPhotos(req.body.messages),
    );
    if (photosLeft !== null) {
      res.status(429).json({
        message:
          photosLeft === 0
            ? `You've sent ${CHAT_PHOTOS_PER_DAY} photos today. You can send more tomorrow, or keep chatting without photos.`
            : `You can send up to ${CHAT_PHOTOS_PER_DAY} photos a day. You have ${photosLeft} left today.`,
        photosLeft,
      });
      return;
    }
  }

  const reply = key
    ? await openReply(key, ownReplyKey(res, req.body.previousReplyId))
    : null;

  try {
    await streamSugarReply(
      req.body.messages,
      res,
      role,
      session?.user.id ?? null,
      reply,
    );
  } finally {
    await reply?.close();
  }
}

// How many photos a customer can still send today, so the chat can say it
// before they send one. null means there is no daily limit.
export async function getPhotosLeft(_req: Request, res: Response) {
  const session = res.locals["sugarSession"] as SugarSession;
  res.json({
    left: !session
      ? 0
      : session.user.role === "ADMIN"
        ? null
        : await chatPhotosLeft(session.user.id),
  });
}

// Sends the rest of a reply to a browser that lost its connection. ?received
// is how many parts it already has.
export async function resumeReply(req: Request, res: Response) {
  const key = ownReplyKey(res, req.params["replyId"]);
  await sendSavedReply(res, key, Number(req.query["received"]) || 0);
}

async function sendSavedReply(
  res: Response,
  key: string | null,
  received: number,
) {
  if (!key || !(await hasReply(key))) {
    res.status(204).end();
    return;
  }

  const gone = new AbortController();
  res.once("close", () => gone.abort());
  res.writeHead(200, UI_MESSAGE_STREAM_HEADERS);
  res.flushHeaders();
  for await (const event of readReply(key, received, gone.signal))
    res.write(event);
  res.end();
}

export async function stopSugarReply(req: Request, res: Response) {
  const key = ownReplyKey(res, req.params["replyId"]);
  if (key) await stopReply(key);
  res.status(204).end();
}
