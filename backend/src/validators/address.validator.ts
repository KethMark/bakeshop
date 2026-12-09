import { z } from "zod";

import {
  isDeliveryLocation,
  isInBohol,
} from "../services/delivery-locations.js";

const requiredText = z.string().trim().min(1).max(100);

// A spot on the map. Also used for where a rider is.
export const mapPointShape = {
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
};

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
  // The customer's map pin, required for new and edited addresses
  ...mapPointShape,
  isDefault: z.boolean().default(false),
})
  // Only Bohol for now: the barangay must be in that city or municipality
  .refine(isDeliveryLocation, {
    path: ["barangay"],
    message: "Choose a city and barangay in Bohol",
  })
  .refine(isInBohol, {
    path: ["latitude"],
    message: "Pin a spot in Bohol",
  });

export const addressIdSchema = z.coerce.number().int().positive().max(2147483647);
