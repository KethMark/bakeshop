import { z } from "zod";

import {
  CAKE_FLAVORS,
  CAKE_FROSTINGS,
  CAKE_SIZES,
  MAX_DECORATIONS,
} from "../services/custom-cake.service.js";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => value || null);

// What the customer fills in on the Custom cake page (or Sugar from a
// photo). The flavor and date can wait until the request is sent.
export const cakeDetailsSchema = z.object({
  size: z.enum(CAKE_SIZES.map((size) => size.id)),
  flavor: z
    .enum(CAKE_FLAVORS)
    .nullish()
    .transform((v) => v ?? null),
  frosting: z.enum(CAKE_FROSTINGS.map((frosting) => frosting.id)),
  decorations: z
    .array(z.string().trim().min(1).max(40))
    .max(MAX_DECORATIONS)
    .default([]),
  message: optionalText(40),
  needBy: z.iso
    .datetime({ offset: true })
    .nullish()
    .transform((value) => (value ? new Date(value) : null)),
  notes: optionalText(300),
});

export type CakeDetails = z.output<typeof cakeDetailsSchema>;

// Sending: an optional draft (from a photo) plus the final details
export const sendCakeRequestSchema = cakeDetailsSchema.extend({
  code: z.string().trim().max(40).nullish(),
});

export const cakeCodeSchema = z.string().trim().min(1).max(40);

export const acceptCakePriceSchema = z.strictObject({
  addressId: z.int32().positive(),
});

export const cakePriceSchema = z.strictObject({
  price: z.number().min(1).max(100_000),
  readyAt: z.iso.datetime({ offset: true }).transform((v) => new Date(v)),
});

export const declineCakeSchema = z.strictObject({
  reason: z.string().trim().min(1).max(300),
});
