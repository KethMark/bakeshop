import { z } from "zod";

// Keep the lengths in sync with frontend/lib/promos.ts
export const promoSchema = z
  .strictObject({
    productId: z.int32().positive("Pick a product."),
    // null promotes the product; a category uses the product for its photo
    category: z.enum(["Cakes", "Cupcakes", "Tarts", "Seasonal"]).nullable(),
    label: z.string().trim().min(1, "Enter a small label.").max(24),
    headline: z.string().trim().min(1, "Enter a headline.").max(60),
    highlight: z.string().trim().max(60),
    text: z.string().trim().min(1, "Enter a short text.").max(120),
    buttonText: z.string().trim().min(1, "Enter the button text.").max(20),
    startsOn: z.iso.date("Pick a start date."),
    endsOn: z.iso.date("Pick an end date.").nullable(),
  })
  .refine(({ headline, highlight }) => headline.includes(highlight), {
    path: ["highlight"],
    message: "Use words from the headline.",
  })
  .refine(({ startsOn, endsOn }) => endsOn === null || endsOn >= startsOn, {
    path: ["endsOn"],
    message: "End on or after the start date.",
  });

export type PromoInput = z.infer<typeof promoSchema>;

export const promoActiveSchema = z.strictObject({ active: z.boolean() });
