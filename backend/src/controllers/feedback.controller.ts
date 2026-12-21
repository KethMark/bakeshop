import type { Request, Response } from "express";
import { fromNodeHeaders } from "better-auth/node";

import { clientIp } from "../middlewares/sugar-rate-limit.js";
import { auth } from "../services/auth.js";
import * as feedbackService from "../services/feedback.service.js";
import { countMessage, DAY } from "../services/sugar-rate-limit.service.js";
import { feedbackSchema } from "../validators/feedback.validator.js";

// Feedback a person can send per day, so a script can't flood the admin page.
// Guests are counted by IP address, signed-in shoppers by account.
const FEEDBACK_PER_DAY = 3;

// Guests can send feedback; a signed-in shopper's is linked to their account
export async function sendFeedback(req: Request, res: Response) {
  const body = feedbackSchema.safeParse(req.body);

  if (!body.success) {
    res.status(422).json({
      message: "Pick 1 to 5 stars and write 3 to 1,000 characters.",
    });
    return;
  }

  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });

  const who = session ? `user:${session.user.id}` : `ip:${clientIp(req)}`;
  const { count, retryAfter } = await countMessage(
    `feedback:${who}:${DAY.name}`,
    DAY.seconds,
  );

  if (count > FEEDBACK_PER_DAY) {
    res.setHeader("Retry-After", String(retryAfter));
    res.status(429).json({
      message: "Thanks, we already have your feedback for today.",
    });
    return;
  }

  res
    .status(201)
    .json(
      await feedbackService.createFeedback(session?.user.id ?? null, body.data),
    );
}

export async function getFeedback(_req: Request, res: Response) {
  res.json(await feedbackService.listFeedback());
}
