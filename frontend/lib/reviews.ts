import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import axios, { isAxiosError } from "axios";

import { productsQueryKey } from "@/hooks/use-products";
import { API_ORIGIN } from "@/lib/api-urls";
import { myOrdersQueryKey } from "@/lib/my-orders";

// Keep in sync with backend/src/validators/review.validator.ts
export const MAX_COMMENT_LENGTH = 200;
// Keep in sync with backend/src/services/review.service.ts
export const MAX_REVIEW_PHOTOS = 3;

export const ratingWords = ["Poor", "Fair", "Okay", "Good", "Excellent"];

export type PublicReview = {
  id: number;
  name: string; // "Ana C."
  rating: number;
  comment: string | null;
  // Signed links to the customer's photos, up to 3
  photos: string[];
  createdAt: string;
  updatedAt: string;
};

export type ReviewPage = {
  average: number;
  count: number;
  reviews: PublicReview[];
  nextCursor: number | null;
};

// Your own review's photos carry their key, to say which to keep on save
export type MyReview = Omit<PublicReview, "name" | "photos"> & {
  photos: { key: string; url: string }[];
};

export type ReviewInput = {
  rating: number;
  comment: string;
  // Keys of the current photos to keep, and new photos to add
  keepPhotos: string[];
  photos: File[];
};

function reviewsUrl(productId: number) {
  return `${API_ORIGIN}/api/v1/products/${productId}/reviews`;
}

export const reviewsQueryKey = (productId: number) =>
  ["reviews", productId] as const;
export const myReviewQueryKey = (productId: number) =>
  ["reviews", productId, "mine"] as const;

export function reviewErrorMessage(error: unknown, fallback: string) {
  return (
    (isAxiosError<{ message?: string }>(error) &&
      error.response?.data.message) ||
    fallback
  );
}

// Newest first, 10 per page; fetchNextPage loads the next 10
export function useProductReviews(productId: number) {
  return useInfiniteQuery({
    queryKey: reviewsQueryKey(productId),
    initialPageParam: null as number | null,
    queryFn: async ({ pageParam }) => {
      const { data } = await axios.get<ReviewPage>(reviewsUrl(productId), {
        params: pageParam ? { cursor: pageParam } : undefined,
      });
      return data;
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
}

// Whether the signed-in customer can review, and their review if any
export function useMyReview(productId: number, signedIn: boolean) {
  return useQuery({
    queryKey: myReviewQueryKey(productId),
    queryFn: async () => {
      const { data } = await axios.get<{
        canReview: boolean;
        review: MyReview | null;
      }>(`${reviewsUrl(productId)}/mine`, { withCredentials: true });
      return data;
    },
    enabled: signedIn,
    retry: false,
  });
}

function useRefreshReviews(productId: number) {
  const queryClient = useQueryClient();

  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: reviewsQueryKey(productId) }),
      // Product cards show the average and count
      queryClient.invalidateQueries({ queryKey: productsQueryKey }),
      // My Orders shows "Rate" or the customer's stars
      queryClient.invalidateQueries({ queryKey: myOrdersQueryKey }),
    ]);
}

// Writes the review, or replaces the customer's existing one
export function useSaveReview(productId: number) {
  const refresh = useRefreshReviews(productId);

  return useMutation({
    mutationFn: async ({ rating, comment, keepPhotos, photos }: ReviewInput) => {
      const form = new FormData();
      form.append("rating", String(rating));
      form.append("comment", comment);
      for (const key of keepPhotos) form.append("keepPhotos", key);
      for (const photo of photos) form.append("photos", photo);

      const { data } = await axios.put<MyReview>(
        `${reviewsUrl(productId)}/mine`,
        form,
        { withCredentials: true },
      );
      return data;
    },
    onSettled: refresh,
  });
}

export function useDeleteReview(productId: number) {
  const refresh = useRefreshReviews(productId);

  return useMutation({
    mutationFn: async () => {
      await axios.delete(`${reviewsUrl(productId)}/mine`, {
        withCredentials: true,
      });
    },
    onSettled: refresh,
  });
}

const relativeTime = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

const steps: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 60 * 60],
  ["month", 30 * 24 * 60 * 60],
  ["week", 7 * 24 * 60 * 60],
  ["day", 24 * 60 * 60],
  ["hour", 60 * 60],
  ["minute", 60],
];

// "2 hours ago", "yesterday", "just now"
export function timeAgo(date: string, now = Date.now()) {
  const seconds = (new Date(date).getTime() - now) / 1000;

  for (const [unit, size] of steps) {
    if (Math.abs(seconds) >= size) {
      return relativeTime.format(Math.round(seconds / size), unit);
    }
  }
  return "just now";
}

// "Maria Lourdes Santos" -> "Maria S.", the same as the API shows publicly
export function shortName(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  const last = parts.at(-1);

  if (!first) return "Customer";
  if (parts.length === 1 || !last) return first;
  return `${first} ${last.charAt(0).toUpperCase()}.`;
}