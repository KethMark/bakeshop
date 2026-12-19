import { z } from "zod";

import { allergens, categories, dietTags } from "./products";

const formSchema = z.object({
  name: z.string().min(1, { message: "Please enter a product name", abort: true }),
  category: z.string().min(1, { message: "Please select a category", abort: true }),
  price: z
    .string()
    .min(1, { message: "Please enter a price", abort: true })
    .regex(/^\d+(\.\d{1,2})?$/, { message: "Enter a valid price, e.g. 48 or 48.00", abort: true }),
  sold: z
    .string()
    .min(1, { message: "Please enter the number sold", abort: true })
    .regex(/^\d+$/, { message: "Sold must be a whole number, 0 or more", abort: true }),
  stock: z
    .string()
    .min(1, { message: "Please enter the stock quantity", abort: true })
    .regex(/^\d+$/, { message: "Stock must be a whole number, 0 or more", abort: true }),
  parStock: z
    .string()
    .min(1, { message: "Please enter the par level", abort: true })
    .regex(/^\d+$/, { message: "Par level must be a whole number", abort: true })
    .refine(
      (value) => Number(value) >= 1 && Number(value) <= 10000,
      "Par level must be from 1 to 10000",
    ),
  image: z.instanceof(File, { message: "Please upload an image" }),
  description: z
    .string()
    .min(1, { message: "Please enter a product description", abort: true })
    .max(500, "Description must not exceed 500 characters"),
  // Optional: null until the shop checks them
  allergens: z.array(z.enum(allergens)).nullable(),
  dietTags: z.array(z.enum(dietTags)),
  // Whether customers can ask for a message on it. null follows the
  // category: Cakes take one.
  takesMessage: z.boolean().nullable(),
});

type ProductFormCreate = z.infer<typeof formSchema>;

// Editing a product: the photo is optional and keeps the current one if empty
export const editProductFormSchema = formSchema
  .pick({
    name: true,
    category: true,
    price: true,
    description: true,
    allergens: true,
    dietTags: true,
    takesMessage: true,
  })
  .extend({
    image: z.union([z.instanceof(File), z.undefined()]),
  });

export type ProductFormEdit = z.infer<typeof editProductFormSchema>;

export const restockFormSchema = z.object({
  quantity: z
    .string()
    .min(1, { message: "Enter a quantity.", abort: true })
    .regex(/^\d+$/, { message: "Enter a whole number.", abort: true })
    .refine(
      (value) => Number(value) >= 1 && Number(value) <= 1000,
      "Enter a number from 1 to 1000.",
    ),
});

export const parStockFormSchema = z.object({
  parStock: formSchema.shape.parStock,
});

const overviewSchema = formSchema.pick({
  name: true,
  category: true,
  image: true,
});

const inventorySchema = formSchema.pick({
  stock: true,
  price: true,
  sold: true,
  parStock: true,
});

const descriptionSchema = formSchema.pick({
  description: true,
});

export {
  categories,
  formSchema,
  overviewSchema,
  inventorySchema,
  descriptionSchema,
  type ProductFormCreate,
};
