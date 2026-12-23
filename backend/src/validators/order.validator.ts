import { z } from "zod";

import { cakeMessage } from "./cart.validator.js";

export const placeOrderSchema = z.strictObject({
  items: z
    .array(
      z.strictObject({
        productId: z.int32().positive(),
        quantity: z.int32().min(1),
        // Left out uses the message saved with the item in the cart
        message: cakeMessage.optional(),
      }),
    )
    .min(1)
    .max(100)
    .refine(
      (items) =>
        new Set(items.map(({ productId }) => productId)).size === items.length,
      "List each product once.",
    ),

  addressId: z.int32().positive(),

  // The total the customer saw, so they never pay a price they didn't see
  total: z.number().nonnegative().optional(),

  // GCash and card need a payment provider first
  paymentMethod: z.literal("cod"),
});
