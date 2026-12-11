import { z } from "zod";

// A week is named by its Monday, like "2026-12-01"
export const weekQuerySchema = z.object({
  week: z.iso.date().optional(),
});

export const planStepParamsSchema = z.object({
  week: z.iso.date(),
  step: z.coerce.number().int().min(0).max(100),
});

export const planStepDoneSchema = z.strictObject({
  done: z.boolean(),
});
