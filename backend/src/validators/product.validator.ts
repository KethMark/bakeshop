import { z } from "zod";

const inventoryCount = z
  .string()
  .regex(/^\d+$/, "Enter a whole number, 0 or more.")
  .transform(Number)
  .pipe(z.int32().nonnegative());

// Full stock for a product: the progress bar's 100% and the base of its
// Low (half) and Critical (a quarter) levels
const parStockRange = z
  .int()
  .min(1, "Par level must be at least 1.")
  .max(10000, "Par level must be 10000 or less.");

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
  parStock: inventoryCount.pipe(parStockRange),

  description: z
    .string()
    .trim()
    .min(1, "Enter a product description.")
    .max(500, "Description must be 500 characters or fewer."),
});

// Edits from the admin product form: name, category, price and description.
// A new photo comes as the optional image file, not a field.
export const updateProductSchema = createProductSchema.pick({
  name: true,
  category: true,
  price: true,
  description: true,
});

export const restockSchema = z.strictObject({
  quantity: z
    .int()
    .min(1, "Add at least 1 unit.")
    .max(1000, "Add up to 1000 units at a time."),
});

export const parStockSchema = z.strictObject({
  parStock: parStockRange,
});
// What a customer typed in Smart search, e.g. "chocolate cake for 10 under ₱1,000"
export const aiSearchSchema = z.strictObject({
  query: z.string().trim().min(1, "Type what you're looking for.").max(200),
});
