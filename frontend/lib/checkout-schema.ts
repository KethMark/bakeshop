import { z } from "zod";

export const addressSchema = z.object({
  street: z.string().trim().min(1, "Please enter your street address"),
  barangay: z.string().trim().min(1, "Please enter your barangay"),
  city: z.string().trim().min(1, "Please enter your city or municipality"),
  province: z.string().trim().min(1, "Please enter your province"),
  phone: z
    .string()
    .trim()
    .regex(
      /^(09\d{9}|\+639\d{9})$/,
      "Enter a valid mobile number",
    ),
});

export type DeliveryAddress = z.infer<typeof addressSchema>;

export const checkoutSchema = z.object({
  deliveryAddress: addressSchema,
  paymentMethod: z.enum(["gcash", "cod", "card"], {
    error: "Select a payment method.",
  }),
});