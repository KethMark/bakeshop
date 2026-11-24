import { z } from "zod";

export const schema = z.object({
  id: z.number(),
  orderId: z.string(),
  name: z.string(),
  product: z.string(),
  status: z.string(),
  amount: z.string(),
});

export type Order = z.infer<typeof schema>;