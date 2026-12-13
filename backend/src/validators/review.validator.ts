import { z } from "zod";

const id = z.coerce.number().int().positive().max(2147483647);

export const productIdParamSchema = id;

// ?cursor= is the nextCursor from the previous page
export const reviewListQuerySchema = z.object({
  cursor: id.optional(),
});

// Sent as a multipart form, so every field arrives as text
export const reviewSchema = z.strictObject({
  rating: z.coerce.number().int().min(1).max(5),
  // An empty comment is stored as null
  comment: z
    .string()
    .trim()
    .max(200)
    .nullish()
    .transform((comment) => comment || null),
  // Keys of the current photos to keep, one field each (a single one
  // arrives as text, several as a list)
  keepPhotos: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((keys) => (keys === undefined ? [] : [keys].flat())),
});