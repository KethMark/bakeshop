import type { Request, Response } from "express";
import { fromNodeHeaders } from "better-auth/node";

import { auth } from "../services/auth.js";
import * as feedbackService from "../services/feedback.service.js";
import { feedbackSchema } from "../validators/feedback.validator.js";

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

  res
    .status(201)
    .json(
      await feedbackService.createFeedback(session?.user.id ?? null, body.data),
    );
}

export async function getFeedback(_req: Request, res: Response) {
  res.json(await feedbackService.listFeedback());
}
