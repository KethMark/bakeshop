import { z } from "zod";

const requiredText = z.string().trim().min(1).max(100);

export const addressSchema = z.strictObject({
  recipientName: requiredText,
  // "Home", "Work"... An empty label is stored as null
  label: z
    .string()
    .trim()
    .max(30)
    .nullish()
    .transform((label) => label || null),
  street: requiredText,
  barangay: requiredText,
  city: requiredText,
  province: requiredText,
  // Same formats the checkout form accepts
  phone: z
    .string()
    .trim()
    .regex(/^(09\d{9}|\+639\d{9})$/),
  isDefault: z.boolean().default(false),
});

export const addressIdSchema = z.coerce.number().int().positive().max(2147483647);
