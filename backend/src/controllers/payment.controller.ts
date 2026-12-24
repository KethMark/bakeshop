import type { Request, Response } from "express";
import { z } from "zod";

import * as paymentService from "../services/payment.service.js";

// The part of PayMongo's message we use: the checkout session it's about.
// Its older messages wrap it in one more "attributes".
const session = z.object({ id: z.string().startsWith("cs_") });
const messageSchema = z.object({
  data: z.union([
    z
      .object({ attributes: z.object({ data: session }) })
      .transform(({ attributes }) => attributes.data.id),
    z.object({ data: session }).transform(({ data }) => data.id),
  ]),
});

export async function payMongoWebhook(req: Request, res: Response) {
  const rawBody: unknown = req.body;

  if (
    !Buffer.isBuffer(rawBody) ||
    !paymentService.isFromPayMongo(rawBody, req.get("paymongo-signature"))
  ) {
    res.status(401).json({ message: "Invalid signature." });
    return;
  }

  const message = messageSchema.safeParse(JSON.parse(rawBody.toString()));

  // Any other error is a 500, so PayMongo sends the message again
  if (message.success) {
    await paymentService.handleCheckoutPaid(message.data.data);
  }
  res.json({ received: true });
}
