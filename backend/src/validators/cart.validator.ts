import { z } from "zod";

export const addCartItemSchema = z.strictObject({
  productId: z.int32().positive(),
});

export const updateCartItemSchema = z.strictObject({
  quantity: z.int32().min(1).optional(),
  selected: z.boolean().optional(),
});