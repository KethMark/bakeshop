import { z } from "zod";

export const addCartItemSchema = z.strictObject({
  productId: z.int32().positive(),
  quantity: z.int32().min(1).default(1),
});

export const updateCartItemSchema = z.strictObject({
  quantity: z.int32().min(1).optional(),
  selected: z.boolean().optional(),
});