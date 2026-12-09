import { z } from "zod";

import { ORDER_DONE, ORDER_OUT_FOR_DELIVERY } from "../services/order-status.js";
import { mapPointShape } from "./address.validator.js";

// Riders are identified by their account (user) id
export const riderIdSchema = z.string().trim().min(1).max(100);

// Google sign-in stores emails in lowercase
export const riderEmailSchema = z.strictObject({
  email: z.string().trim().toLowerCase().pipe(z.email()),
});

// Riders can only start a delivery or mark it delivered
export const riderStatusSchema = z.strictObject({
  status: z.enum([ORDER_OUT_FOR_DELIVERY, ORDER_DONE]),
});

export const riderLocationSchema = z.strictObject(mapPointShape);
