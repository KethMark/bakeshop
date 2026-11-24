import { z } from "zod";

export const customerSchema = z.object({
  id: z.number(),
  name: z.string(),
  orders: z.number(),
  totalSpent: z.string(),
  createdAt: z.string(),
  address: z.string(),
});

export type Customer = z.infer<typeof customerSchema>;