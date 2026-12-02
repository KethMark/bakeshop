import { z } from "zod";

const requiredText = z.string().trim().min(1).max(100);

export const addressSchema = z.strictObject({
  street: requiredText,
  barangay: requiredText,
  city: requiredText,
  province: requiredText,
  phone: z.string().trim().regex(/^09\d{9}$/),
});