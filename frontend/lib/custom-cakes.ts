import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios, { isAxiosError } from "axios";
import { z } from "zod";

import { API_ORIGIN } from "@/lib/api-urls";
import { myOrdersQueryKey } from "@/lib/my-orders";

const customCakesUrl = `${API_ORIGIN}/api/v1/custom-cakes`;
const adminCustomCakesUrl = `${API_ORIGIN}/api/v1/admin/custom-cakes`;

// GET /api/v1/custom-cakes/options: the shop's price list
export type CakeOptions = {
  sizes: { id: string; label: string; serves: string; price: number }[];
  flavors: string[];
  frostings: { id: string; price: number }[];
  decorationPrice: { low: number; high: number };
  maxDecorations: number;
  leadDays: number;
  // "2026-12-15", in shop time
  earliestDay: string;
};

export type CakeStatus =
  | "Draft"
  | "New"
  | "Price sent"
  | "Accepted"
  | "Declined"
  | "Cancelled";

// The status pill: customers see label, the admin sees adminLabel
export const cakeStatusInfo: Record<
  CakeStatus,
  { label: string; adminLabel: string; pill: string }
> = {
  Draft: {
    label: "Draft",
    adminLabel: "Draft",
    pill: "bg-muted text-muted-foreground",
  },
  New: {
    label: "Waiting for price",
    adminLabel: "New",
    pill: "bg-amber-50 text-amber-800 border-amber-200",
  },
  "Price sent": {
    label: "Price ready",
    adminLabel: "Price sent",
    pill: "bg-sky-50 text-sky-800 border-sky-200",
  },
  Accepted: {
    label: "Ordered",
    adminLabel: "Accepted",
    pill: "bg-green-50 text-green-800 border-green-200",
  },
  Declined: {
    label: "Declined",
    adminLabel: "Declined",
    pill: "bg-muted text-muted-foreground",
  },
  Cancelled: {
    label: "Cancelled",
    adminLabel: "Cancelled",
    pill: "bg-muted text-muted-foreground",
  },
};

export type CakeRequest = {
  code: string;
  status: CakeStatus;
  // A signed link to the customer's photo, if they sent one
  photo: string | null;
  sugarNotes: string | null;
  size: string;
  flavor: string | null;
  frosting: string;
  decorations: string[];
  message: string | null;
  needBy: string | null;
  notes: string | null;
  estimate: { low: number; high: number };
  // The shop's price and ready time, once sent
  price: number | null;
  readyAt: string | null;
  declineReason: string | null;
  createdAt: string;
};

// On My Orders and the admin page: the order once the price is accepted
export type SentCakeRequest = CakeRequest & { orderCode: string | null };

export type AdminCakeRequest = SentCakeRequest & {
  customer: { name: string; email: string };
};

// What the Custom cake page and Sugar send
export const cakeFormSchema = z.object({
  size: z.string().min(1, "Pick a size"),
  flavor: z.string().min(1, "Pick a flavor"),
  frosting: z.string().min(1),
  decorations: z.array(z.string()),
  message: z.string().max(40, "Keep the message under 40 characters"),
  needBy: z.string().min(1, "Pick when you need the cake"),
  notes: z.string().max(300, "Keep it under 300 characters"),
});

export type CakeForm = z.infer<typeof cakeFormSchema>;

export const customCakesQueryKey = ["custom-cakes"] as const;
export const adminCustomCakesQueryKey = ["admin", "custom-cakes"] as const;

export function cakeErrorMessage(error: unknown, fallback: string) {
  return (
    (isAxiosError<{ message?: string }>(error) &&
      error.response?.data.message) ||
    fallback
  );
}

// The price range for a cake, worked out like the server does
export function estimate(
  options: CakeOptions,
  cake: { size: string; frosting: string; decorations: string[] },
) {
  const size = options.sizes.find((s) => s.id === cake.size)?.price ?? 0;
  const frosting =
    options.frostings.find((f) => f.id === cake.frosting)?.price ?? 0;
  const count = cake.decorations.length;
  return {
    low: size + frosting + count * options.decorationPrice.low,
    high: size + frosting + count * options.decorationPrice.high,
  };
}

const wholePeso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
});

// "₱2,300 – ₱2,900"
export function priceRange(range: { low: number; high: number }) {
  return `${wholePeso.format(range.low)} – ${wholePeso.format(range.high)}`;
}

// Same labels as the price list, e.g. '2 tiers, 6" on 8"'
export const sizeLabels: Record<string, string> = {
  "6": '6" round',
  "8": '8" round',
  "10": '10" round',
  "2tier": '2 tiers, 6" on 8"',
};

// "8" round, Ube chiffon, buttercream"
export function cakeTitle(
  cake: Pick<CakeRequest, "size" | "flavor" | "frosting">,
) {
  return [
    sizeLabels[cake.size] ?? cake.size,
    cake.flavor,
    cake.frosting.toLowerCase(),
  ]
    .filter(Boolean)
    .join(", ");
}

// "Sat, Dec 19, 2 PM"
export function formatCakeTime(iso: string) {
  return new Date(iso).toLocaleString("en-PH", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// An ISO time as a datetime-local value, in the browser's time
export function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

export function useCakeOptions() {
  return useQuery({
    queryKey: [...customCakesQueryKey, "options"],
    queryFn: async () => {
      const { data } = await axios.get<CakeOptions>(
        `${customCakesUrl}/options`,
      );
      return data;
    },
    staleTime: 60 * 60 * 1000,
  });
}

// A draft Sugar filled in, from the page's photo or from the chat
export function useCakeDraft(code: string | null) {
  return useQuery({
    queryKey: [...customCakesQueryKey, "draft", code],
    queryFn: async () => {
      const { data } = await axios.get<CakeRequest>(
        `${customCakesUrl}/${encodeURIComponent(code!)}`,
        { withCredentials: true },
      );
      return data;
    },
    enabled: !!code,
    retry: false,
  });
}

// Sugar reads the photo and saves a draft
export function useReadCakePhoto() {
  return useMutation({
    mutationFn: async (image: File) => {
      const { data } = await axios.postForm<CakeRequest>(
        `${customCakesUrl}/photo`,
        { image },
        { withCredentials: true },
      );
      return data;
    },
    retry: false,
  });
}

export function useSendCakeRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      code,
      ...cake
    }: CakeForm & { code: string | null }) => {
      const { data } = await axios.post<CakeRequest>(
        customCakesUrl,
        {
          ...cake,
          code,
          needBy: new Date(cake.needBy).toISOString(),
          message: cake.message || null,
          notes: cake.notes || null,
        },
        { withCredentials: true },
      );
      return data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: customCakesQueryKey }),
  });
}

// The customer's sent requests, for My Orders
export function useMyCakeRequests(signedIn: boolean) {
  return useQuery({
    queryKey: [...customCakesQueryKey, "mine"],
    queryFn: async () => {
      const { data } = await axios.get<SentCakeRequest[]>(customCakesUrl, {
        withCredentials: true,
      });
      return data;
    },
    enabled: signedIn,
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
  });
}

// Accepting places the order, so My Orders refreshes too
export function useAcceptCakePrice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      code,
      addressId,
    }: {
      code: string;
      addressId: number;
    }) => {
      const { data } = await axios.post<{ orderCode: string }>(
        `${customCakesUrl}/${encodeURIComponent(code)}/accept`,
        { addressId },
        { withCredentials: true },
      );
      return data;
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: customCakesQueryKey }),
        queryClient.invalidateQueries({ queryKey: myOrdersQueryKey }),
      ]),
  });
}

export function useCancelCakeRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (code: string) => {
      await axios.post(
        `${customCakesUrl}/${encodeURIComponent(code)}/cancel`,
        {},
        { withCredentials: true },
      );
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: customCakesQueryKey }),
  });
}

export function useAdminCakeRequests() {
  return useQuery({
    queryKey: adminCustomCakesQueryKey,
    queryFn: async () => {
      const { data } = await axios.get<AdminCakeRequest[]>(
        adminCustomCakesUrl,
        {
          withCredentials: true,
        },
      );
      return data;
    },
    refetchOnWindowFocus: true,
  });
}

export function useSendCakePrice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      code,
      price,
      readyAt,
    }: {
      code: string;
      price: number;
      readyAt: string;
    }) => {
      await axios.post(
        `${adminCustomCakesUrl}/${encodeURIComponent(code)}/price`,
        { price, readyAt: new Date(readyAt).toISOString() },
        { withCredentials: true },
      );
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: adminCustomCakesQueryKey }),
  });
}

export function useDeclineCakeRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ code, reason }: { code: string; reason: string }) => {
      await axios.post(
        `${adminCustomCakesUrl}/${encodeURIComponent(code)}/decline`,
        { reason },
        { withCredentials: true },
      );
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: adminCustomCakesQueryKey }),
  });
}
