import { z } from "zod";

import { addressSchema } from "@/lib/checkout-schema";
import { isDeliveryLocation } from "@/lib/delivery-locations";

// A second ID the rider may add next to their driver's license
export const SECOND_ID_TYPES = ["PhilSys", "UMID", "Passport"] as const;

// Everything the Add rider and Edit details dialog holds. Dates are
// "YYYY-MM-DD" from the date inputs. Photos are only set when newly chosen.
export type RiderFormValues = {
  email: string;
  fullName: string;
  birthday: string;
  licenseNumber: string;
  licenseExpiresAt: string;
  licenseFront?: File;
  licenseBack?: File;
  secondIdType: "" | (typeof SECOND_ID_TYPES)[number];
  secondIdNumber: string;
  secondId?: File;
  mobile: string;
  street: string;
  barangay: string;
  city: string;
  province: string;
  plateNumber: string;
  emergencyName: string;
  emergencyRelationship: string;
  emergencyPhone: string;
  emergencyConfirmed: boolean;
  consent: boolean;
  verified: boolean;
  // Editing: the photos already saved, so new ones are optional
  hasSavedLicense: boolean;
  hasSavedSecondId: boolean;
};

const photo = z.instanceof(File).optional();
const { phone } = addressSchema.shape;

// One schema per step of the dialog, checked before going on
export const riderStepSchemas = [
  z.object({
    email: z.email("Enter the Google email they signed in with"),
  }),

  z
    .object({
      licenseFront: photo,
      licenseBack: photo,
      hasSavedLicense: z.boolean(),
      fullName: z
        .string()
        .trim()
        .min(1, "Enter the full name on the ID")
        .max(100, "Keep it under 100 characters"),
      birthday: z.iso.date("Enter the birthday on the ID"),
      licenseNumber: z
        .string()
        .trim()
        .min(5, "Enter the license number")
        .max(30, "Check the license number"),
      licenseExpiresAt: z.iso.date("Enter when the license expires"),
      secondIdType: z.enum(["", ...SECOND_ID_TYPES]),
      secondIdNumber: z.string().trim().max(30, "Check the ID number"),
      secondId: photo,
      hasSavedSecondId: z.boolean(),
    })
    .refine((v) => v.hasSavedLicense || v.licenseFront, {
      path: ["licenseFront"],
      message: "Add a photo of the front of the license",
    })
    .refine((v) => v.hasSavedLicense || v.licenseBack, {
      path: ["licenseBack"],
      message: "Add a photo of the back of the license",
    })
    .refine((v) => !v.secondIdType || v.secondIdNumber, {
      path: ["secondIdNumber"],
      message: "Enter the second ID's number",
    })
    .refine((v) => !v.secondIdType || v.secondId || v.hasSavedSecondId, {
      path: ["secondId"],
      message: "Add a photo of the second ID",
    }),

  z
    .object({
      mobile: phone,
      street: addressSchema.shape.street,
      province: z.string(),
      city: z.string(),
      barangay: z.string(),
      plateNumber: z
        .string()
        .trim()
        .min(2, "Enter the motorbike's plate number")
        .max(12, "Check the plate number"),
    })
    .refine(isDeliveryLocation, {
      path: ["barangay"],
      message: "Choose their city and barangay in Bohol",
    }),

  z.object({
    emergencyName: z
      .string()
      .trim()
      .min(1, "Enter the emergency contact's name")
      .max(100, "Keep it under 100 characters"),
    emergencyRelationship: z
      .string()
      .trim()
      .min(1, "Enter how they're related, e.g. Mother")
      .max(40, "Keep it under 40 characters"),
    emergencyPhone: phone,
    emergencyConfirmed: z.boolean(),
  }),

  z
    .object({
      consent: z.literal(true, "The rider has to agree first"),
      verified: z.boolean(),
      emergencyConfirmed: z.boolean(),
    })
    .refine((v) => !v.verified || v.emergencyConfirmed, {
      path: ["verified"],
      message: "Call the emergency contact first (step 4)",
    }),
];
