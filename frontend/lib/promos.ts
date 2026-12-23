import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { z } from "zod";

import { productsQueryKey } from "@/hooks/use-products";
import { API_ORIGIN } from "@/lib/api-urls";
import { categories, type Category, type Product } from "@/lib/products";

// A slide the shop added to the home page banner. It promotes its product, or
// a whole category with the product as the photo.
export type Promo = {
  id: number;
  productId: number;
  category: Category | null;
  // Percent off; 0 only on promos saved before discounts
  discount: number;
  label: string;
  headline: string;
  // The part of the headline shown in red; "" for none
  highlight: string;
  text: string;
  buttonText: string;
  // First and last day it shows, in shop time ("2026-12-26")
  startsOn: string;
  endsOn: string | null;
};

export type AdminPromo = Promo & {
  active: boolean;
  status: "Showing now" | "Scheduled" | "Off" | "Ended";
};

const field = (name: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `Enter the ${name}`)
    .max(max, `Keep it to ${max} characters`);

// Keep in sync with backend/src/validators/promo.validator.ts
export const promoSchema = z
  .object({
    category: z.enum(categories).nullable(),
    productId: z.number("Pick a product"),
    discount: z
      .int("Enter a whole number from 1 to 90")
      .min(1, "Enter a whole number from 1 to 90")
      .max(90, "Enter a whole number from 1 to 90"),
    headline: field("headline", 60),
    highlight: z.string().trim(),
    label: field("small label", 24),
    text: field("short text", 120),
    buttonText: field("button text", 20),
    startsOn: z.iso.date("Pick a start date"),
    endsOn: z.iso.date("Pick an end date").nullable(),
  })
  .refine(({ headline, highlight }) => headline.includes(highlight), {
    path: ["highlight"],
    message: "Use words from the headline",
  })
  .refine(({ startsOn, endsOn }) => endsOn === null || endsOn >= startsOn, {
    path: ["endsOn"],
    message: "End on or after the start date",
  });

export type PromoInput = z.infer<typeof promoSchema>;

const shortDay = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

// "2026-12-26" as "Dec 26"
export function promoDay(day: string) {
  return shortDay.format(new Date(day));
}

// The product as it looks at this percent off, for the form's preview. Whole
// pesos, like todaysPrices in backend/src/services/promo.service.ts.
export function withDiscount(product: Product, discount: number): Product {
  const regularPrice = product.sale?.regularPrice ?? product.price;
  const price = Math.round((regularPrice * (100 - discount)) / 100);
  return discount > 0 && price < regularPrice
    ? { ...product, price, sale: { regularPrice, discount } }
    : { ...product, price: regularPrice, sale: null };
}

const promosQueryKey = ["promos"] as const;
const adminPromosUrl = `${API_ORIGIN}/api/v1/admin/promos`;

// The promos showing today. The shop works without them, so a failed load
// isn't retried.
export function usePromos() {
  return useQuery({
    queryKey: promosQueryKey,
    queryFn: async () => {
      const { data } = await axios.get<Promo[]>(`${API_ORIGIN}/api/v1/promos`);
      return data;
    },
    retry: false,
    staleTime: 60_000,
  });
}

// Every promo, newest first
export function useAdminPromos() {
  return useQuery({
    queryKey: [...promosQueryKey, "admin"],
    queryFn: async () => {
      const { data } = await axios.get<AdminPromo[]>(adminPromosUrl, {
        withCredentials: true,
      });
      return data;
    },
  });
}

function usePromoMutation<T>(mutationFn: (input: T) => Promise<unknown>) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    // Promos change the products' prices too
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: promosQueryKey }),
        queryClient.invalidateQueries({ queryKey: productsQueryKey }),
      ]),
  });
}

// Adds a promo, or saves changes to the one with this id
export function useSavePromo(id: number | null) {
  return usePromoMutation((input: PromoInput) =>
    id === null
      ? axios.post(adminPromosUrl, input, { withCredentials: true })
      : axios.put(`${adminPromosUrl}/${id}`, input, { withCredentials: true }),
  );
}

// Turns a promo on or off
export function useSetPromoActive(id: number) {
  return usePromoMutation((active: boolean) =>
    axios.patch(
      `${adminPromosUrl}/${id}/active`,
      { active },
      { withCredentials: true },
    ),
  );
}

export function useDeletePromo(id: number) {
  return usePromoMutation(() =>
    axios.delete(`${adminPromosUrl}/${id}`, { withCredentials: true }),
  );
}
