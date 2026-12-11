import { z } from "zod";

import { isDeliveryLocation } from "../services/delivery-locations.js";
import { addressSchema, mapPointShape } from "./address.validator.js";

// Riders are identified by their account (user) id
export const riderIdSchema = z.string().trim().min(1).max(100);

// Google sign-in stores emails in lowercase
export const riderEmailSchema = z.strictObject({
  email: z.string().trim().toLowerCase().pipe(z.email()),
});

// Starting a trip with one or more orders (route optimizing takes up to 12
// points: where the rider is and 11 stops)
export const riderStartSchema = z.strictObject({
  ids: z.array(z.number().int().positive()).min(1).max(11),
});

// Marking delivered sends where the phone is, how accurate that is in
// meters, and when the rider tapped (it may have waited for a signal)
export const riderDeliveredSchema = z.strictObject({
  ...mapPointShape,
  accuracy: z.number().min(0).max(100_000),
  at: z.iso
    .datetime()
    .transform((at) => new Date(at))
    .optional(),
});

// The admin's drop-off range setting, in meters
export const dropOffRangeSchema = z.strictObject({
  dropOffRange: z.number().int().min(25).max(1000),
});

export const riderLocationSchema = z.strictObject(mapPointShape);

// A calendar day, e.g. "2026-12-11". Kept as midnight UTC.
const day = z.iso.date().transform((date) => new Date(date));

// Multipart forms send checkboxes as "true" or "false"
const checkbox = z.enum(["true", "false"]).transform((value) => value === "true");

const text = z.string().trim().min(1).max(100);

// The second ID a rider may add next to their driver's license
export const SECOND_ID_TYPES = ["PhilSys", "UMID", "Passport"] as const;

// The Add rider and Edit details form. The ID photos come as files.
export const riderProfileSchema = z
  .strictObject({
    fullName: text,
    birthday: day,
    mobile: addressSchema.shape.phone,
    street: addressSchema.shape.street,
    barangay: addressSchema.shape.barangay,
    city: addressSchema.shape.city,
    province: addressSchema.shape.province,
    plateNumber: z.string().trim().toUpperCase().min(2).max(12),
    licenseNumber: z.string().trim().toUpperCase().min(5).max(30),
    licenseExpiresAt: day,
    // An empty type means no second ID
    secondIdType: z
      .enum(["", ...SECOND_ID_TYPES])
      .default("")
      .transform((type) => type || null),
    secondIdNumber: z
      .string()
      .trim()
      .toUpperCase()
      .max(30)
      .default("")
      .transform((number) => number || null),
    emergencyName: text,
    emergencyRelationship: z.string().trim().min(1).max(40),
    emergencyPhone: addressSchema.shape.phone,
    emergencyConfirmed: checkbox,
    // The rider has to agree to the shop keeping these details
    consent: z.literal("true"),
    verified: checkbox,
  })
  .refine(isDeliveryLocation, {
    path: ["barangay"],
    message: "Choose the city and barangay in Bohol.",
  })
  .refine(({ secondIdType, secondIdNumber }) => !secondIdType || secondIdNumber, {
    path: ["secondIdNumber"],
    message: "Enter the second ID's number.",
  })
  // Calling the emergency contact is part of verifying a rider
  .refine(({ verified, emergencyConfirmed }) => !verified || emergencyConfirmed, {
    path: ["emergencyConfirmed"],
    message: "Call the emergency contact before verifying.",
  });

// ?date=2026-12-11 for a rider's deliveries that day; today when left out
export const riderDayQuerySchema = z.object({
  date: z.iso.date().optional(),
});
