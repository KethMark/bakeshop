import { z } from "zod";

const inventoryCount = z
  .string()
  .regex(/^\d+$/, "Enter a whole number, 0 or more.")
  .transform(Number)
  .pipe(z.int32().nonnegative());

export const createProductSchema = z.strictObject({
  name: z.string().trim().min(1, "Enter a product name."),

  category: z.enum(["Cakes", "Cupcakes", "Tarts", "Seasonal"]),

  price: z
    .string()
    .regex(
      /^0*\d{1,10}(?:\.\d{1,2})?$/,
      "Enter a price from 0 to 9999999999.99 with up to two decimal places.",
    ),

  sold: inventoryCount,
  stock: inventoryCount,

  description: z
    .string()
    .trim()
    .min(1, "Enter a product description.")
    .max(500, "Description must be 500 characters or fewer."),
});

export const restockSchema = z.strictObject({
  quantity: z
    .int()
    .min(1, "Add at least 1 unit.")
    .max(1000, "Add up to 1000 units at a time."),
});