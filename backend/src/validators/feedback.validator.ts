import { z } from "zod";

export const feedbackSchema = z.strictObject({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(3).max(1000),
});
