import { z } from "zod";

export const orderIdParamSchema = z.coerce
  .number()
  .int()
  .positive()
  .max(2147483647);

// The only change an admin can make: an order in process becomes done
export const orderStatusSchema = z.strictObject({
  status: z.literal("Done"),
});