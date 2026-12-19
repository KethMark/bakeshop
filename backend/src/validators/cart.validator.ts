import { z } from "zod";

// Message to write on a cake. Empty means no message.
export const cakeMessage = z
  .string()
  .trim()
  .max(40)
  .nullable()
  .transform((value) => value || null);

export const addCartItemSchema = z.strictObject({
  productId: z.int32().positive(),
  quantity: z.int32().min(1).default(1),
  // Left out (like the menu's Add button) keeps the message already in the cart
  message: cakeMessage.optional(),
});

export const updateCartItemSchema = z.strictObject({
  quantity: z.int32().min(1).optional(),
  selected: z.boolean().optional(),
});