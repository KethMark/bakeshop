import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

import { adminCustomersQueryKey } from "@/lib/admin-customers";
import { API_ORIGIN } from "@/lib/api-urls";

// The shop's contact email, shown beside the contact form and on the legal
// pages
export const SHOP_EMAIL = "aseronberou@gmail.com";

// Keep in sync with backend/src/services/concern.service.ts
export const ORDER_PROBLEM = "Order problem or refund";
export const concernTopics = [
  ORDER_PROBLEM,
  "Report a review",
  "Privacy request",
  "Account",
  "Other",
] as const;
export type ConcernTopic = (typeof concernTopics)[number];
export type ConcernStatus = "New" | "In progress" | "Resolved";

export const concernStatusPill: Record<ConcernStatus, string> = {
  New: "bg-red-50 text-red-700 border-red-200",
  "In progress": "bg-amber-50 text-amber-800 border-amber-200",
  Resolved: "bg-green-50 text-green-800 border-green-200",
};

// A customer can follow up on an open concern this many days after they
// last wrote. Keep in sync with backend/src/services/concern.service.ts
export const FOLLOW_UP_DAYS = 5;

// What the contact form starts with (Sugar fills it in from the chat). With
// followUp, it sends a follow-up on that concern instead of a new one.
export type ConcernDraft = {
  topic?: ConcernTopic;
  order?: string | null;
  reviewId?: number | null;
  message?: string;
  followUp?: { id: number; code: string; sentAt: string };
};

// One of the customer's own concerns, from GET /api/v1/concerns/mine
export type MyConcern = {
  id: number;
  code: string;
  topic: ConcernTopic;
  status: ConcernStatus;
  message: string;
  order: string | null;
  createdAt: string;
  resolvedAt: string | null;
  followUps: number;
  lastSentAt: string;
  // When they may follow up; null once it's resolved
  followUpFrom: string | null;
};

export type ConcernInput = {
  topic: ConcernTopic;
  order: string;
  reviewId: number | null;
  message: string;
  photo: File | null;
  source: "form" | "sugar";
};

export type AdminConcern = {
  id: number;
  code: string;
  topic: ConcernTopic;
  status: ConcernStatus;
  message: string;
  source: "form" | "sugar";
  createdAt: string;
  resolvedAt: string | null;
  customer: { id: string; name: string; email: string };
  order: string | null;
  // The reported review and who wrote it; null once it's removed
  review: {
    id: number;
    product: string;
    comment: string | null;
    writer: { id: string; name: string };
  } | null;
  // A signed link, valid for an hour
  photo: string | null;
  // The customer's follow-ups after no reply, oldest first
  followUps: { message: string; source: "form" | "sugar"; createdAt: string }[];
};

const concernsUrl = `${API_ORIGIN}/api/v1/concerns`;
const adminConcernsUrl = `${API_ORIGIN}/api/v1/admin/concerns`;
export const adminConcernsQueryKey = ["admin", "concerns"] as const;

export function useSendConcern() {
  return useMutation({
    mutationFn: async (input: ConcernInput) => {
      const form = new FormData();
      form.append("topic", input.topic);
      form.append("order", input.order);
      if (input.reviewId) form.append("reviewId", String(input.reviewId));
      form.append("message", input.message);
      form.append("source", input.source);
      if (input.photo) form.append("photo", input.photo);

      const { data } = await axios.post<{ id: number; code: string }>(
        concernsUrl,
        form,
        { withCredentials: true },
      );
      return data;
    },
  });
}

// A follow-up on the customer's own open concern, at least 5 days after
// they last wrote
export function useSendFollowUp() {
  return useMutation({
    mutationFn: async (input: {
      id: number;
      message: string;
      source: "form" | "sugar";
    }) => {
      const { data } = await axios.post<{ code: string }>(
        `${concernsUrl}/${input.id}/follow-ups`,
        { message: input.message, source: input.source },
        { withCredentials: true },
      );
      return data;
    },
  });
}

async function fetchConcerns() {
  const { data } = await axios.get<AdminConcern[]>(adminConcernsUrl, {
    withCredentials: true,
  });
  return data;
}

// Every concern, newest first
export function useAdminConcerns() {
  return useQuery({
    queryKey: adminConcernsQueryKey,
    queryFn: fetchConcerns,
    refetchOnWindowFocus: true,
  });
}

// The sidebar's count of new concerns. Its own key (under the same prefix,
// so status changes refresh it): the sidebar loads before the page, and a
// shared cache would make the page's first render differ from the server's.
export function useNewConcernCount() {
  return useQuery({
    queryKey: [...adminConcernsQueryKey, "new-count"],
    queryFn: fetchConcerns,
    select: (concerns) =>
      concerns.filter((concern) => concern.status === "New").length,
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
  });
}

export function useSetConcernStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: number;
      status: ConcernStatus;
    }) => {
      await axios.patch(
        `${adminConcernsUrl}/${id}`,
        { status },
        { withCredentials: true },
      );
    },
    // The customer page lists their resolved concerns too
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: adminConcernsQueryKey }),
        queryClient.invalidateQueries({ queryKey: adminCustomersQueryKey }),
      ]),
  });
}

// "Dec 17, 2026"
export function formatConcernDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// Opens the admin's own email app with the reply filled in, quoting what the
// customer wrote. The photo isn't attached. Without a reply (one Sugar
// drafted), it starts from a greeting and sign-off to write between.
export function replyMailto(
  concern: Pick<
    AdminConcern,
    "code" | "topic" | "message" | "createdAt" | "order" | "customer"
  >,
  reply?: string,
) {
  const firstName = concern.customer.name.split(" ")[0] || "there";
  const subject = `Re: Whiskly concern ${concern.code} · ${concern.topic}`;
  const body = [
    reply ??
      [`Hi ${firstName},`, "", "[Your reply here]", "", "Thank you,", "Whiskly Bakeshop"].join("\n"),
    "",
    `On ${formatConcernDate(concern.createdAt)} you wrote (concern ${concern.code}):`,
    `Topic: ${concern.topic}`,
    ...(concern.order ? [`Order: ${concern.order}`] : []),
    `"${concern.message}"`,
  ].join("\n");

  return `mailto:${concern.customer.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
