import { z } from "zod";

import { isDeliveryLocation, isInBohol } from "@/lib/delivery-locations";

// Fields the address form sends. isDefault comes from the checkbox, not FormData.
export const addressSchema = z
  .object({
    recipientName: z
      .string()
      .trim()
      .min(1, "Please enter the recipient's name")
      .max(100, "Keep the name under 100 characters"),
    label: z.string().trim().max(30, "Keep the label under 30 characters"),
    street: z.string().trim().min(1, "Please enter your house no. or street"),
    barangay: z.string(),
    city: z.string(),
    province: z.string(),
    phone: z
      .string()
      .trim()
      .regex(/^(09\d{9}|\+639\d{9})$/, "Enter a valid mobile number"),
    // From the pin map; empty until the customer moves the map
    latitude: z.number({ error: "Pin your house on the map" }),
    longitude: z.number({ error: "Pin your house on the map" }),
  })
  // The location picker only offers Bohol places, but older addresses were typed in
  .refine(isDeliveryLocation, {
    path: ["barangay"],
    message: "Choose your city and barangay in Bohol",
  })
  .refine(isInBohol, {
    path: ["latitude"],
    message: "Move the pin to your house in Bohol",
  });

export type AddressFormValues = z.infer<typeof addressSchema>;

export const checkoutSchema = z.object({
  addressId: z.number({ error: "Choose a delivery address." }),
  paymentMethod: z.enum(["gcash", "cod", "card"], {
    error: "Select a payment method.",
  }),
});
