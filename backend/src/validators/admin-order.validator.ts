import { z } from "zod";

import { ORDER_STATUSES } from "../services/order-status.js";

export const orderIdParamSchema = z.coerce
  .number()
  .int()
  .positive()
  .max(2147483647);

// Which moves are allowed is checked by the service
export const orderStatusSchema = z.strictObject({
  status: z.enum(ORDER_STATUSES),
});

// Who delivers these orders. null takes the rider off them.
export const orderRiderSchema = z.strictObject({
  ids: z.array(orderIdParamSchema).min(1).max(50),
  riderId: z.string().trim().min(1).max(100).nullable(),
});
