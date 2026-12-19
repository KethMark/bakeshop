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

// What the admin form offers. Keep in sync with frontend/lib/products.ts.
export const ALLERGENS = [
  "Milk",
  "Eggs",
  "Wheat/gluten",
  "Tree nuts",
  "Peanuts",
  "Soy",
] as const;
export const DIET_TAGS = [
  "Less sugar",
  "Sugar-free",
  "Gluten-free",
  "Eggless",
] as const;

// The admin form sends each list as JSON text. Lists are saved as JSON text
// without repeats.
const jsonText = z.string().transform((text, ctx) => {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    ctx.issues.push({ code: "custom", message: "Choose from the list.", input: text });
    return z.NEVER;
  }
});

const toJsonText = (list: string[]) => JSON.stringify([...new Set(list)]);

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

  // Both optional. Allergens are null (sent as "null") until the shop fills
  // them in, and [] when the product has none of them.
  allergens: jsonText
    .pipe(z.array(z.enum(ALLERGENS, "Choose from the list.")).nullable())
    .transform((list) => list && toJsonText(list))
    .exactOptional(),
  dietTags: jsonText
    .pipe(z.array(z.enum(DIET_TAGS, "Choose from the list.")))
    .transform(toJsonText)
    .exactOptional(),

  // "true" or "false" from the form's switch. Left out follows the category.
  takesMessage: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .exactOptional(),
});

// Edits from the admin product form: name, category, price, description,
// allergens, diet tags and whether it takes a message. A new photo comes as the optional image file, not
// a field.
export const updateProductSchema = createProductSchema.pick({
  name: true,
  category: true,
  price: true,
  description: true,
  allergens: true,
  dietTags: true,
  takesMessage: true,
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
