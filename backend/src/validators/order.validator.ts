import { z } from "zod";

export const placeOrderSchema = z.strictObject({
  items: z
    .array(
      z.strictObject({
        productId: z.int32().positive(),
        quantity: z.int32().min(1),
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

  // GCash and card need a payment provider first
  paymentMethod: z.literal("cod"),
});
