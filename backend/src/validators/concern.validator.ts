import { z } from "zod";

import {
  CONCERN_STATUSES,
  CONCERN_TOPICS,
} from "../services/concern.service.js";

const id = z.coerce.number().int().positive().max(2147483647);

export const concernIdParamSchema = id;

// Sent as a multipart form (with an optional photo), so every field arrives
// as text. Empty optional fields are stored as null.
export const concernSchema = z.strictObject({
  topic: z.enum(CONCERN_TOPICS),
  order: z
    .string()
    .trim()
    .max(40)
    .nullish()
    .transform((order) => order || null),
  reviewId: z
    .union([z.literal(""), id])
    .nullish()
    .transform((reviewId) => reviewId || null),
  message: z.string().trim().min(10).max(1000),
  source: z.enum(["form", "sugar"]).default("form"),
});

export const concernStatusSchema = z.strictObject({
  status: z.enum(CONCERN_STATUSES),
});

export const followUpSchema = z.strictObject({
  message: z.string().trim().min(10).max(1000),
  source: z.enum(["form", "sugar"]).default("form"),
});
