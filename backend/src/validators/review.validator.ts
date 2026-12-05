import { z } from "zod";

const id = z.coerce.number().int().positive().max(2147483647);

export const productIdParamSchema = id;

// ?cursor= is the nextCursor from the previous page
export const reviewListQuerySchema = z.object({
  cursor: id.optional(),
});

export const reviewSchema = z.strictObject({
  rating: z.int().min(1).max(5),
  // An empty comment is stored as null
  comment: z
    .string()
    .trim()
    .max(200)
    .nullish()
    .transform((comment) => comment || null),
});