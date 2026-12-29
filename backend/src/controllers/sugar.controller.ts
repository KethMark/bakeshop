import type { Request, Response } from "express";
import { UI_MESSAGE_STREAM_HEADERS } from "ai";

import type { SugarSession } from "../middlewares/sugar-rate-limit.js";
import {
  claimReply,
  hasReply,
  openReply,
  readReply,
  replyKey,
  stopReply,
} from "../services/sugar-reply.service.js";
import { streamSugarReply } from "../services/sugar.service.js";
import { checkSugarMessages } from "../validators/sugar.validator.js";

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
  const problem = checkSugarMessages(req.body?.messages);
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
