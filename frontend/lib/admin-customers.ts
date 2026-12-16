import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

import type { Customer, CustomerDetail } from "@/components/customers/schema";
import { API_ORIGIN } from "@/lib/api-urls";

const adminCustomersUrl = `${API_ORIGIN}/api/v1/admin/customers`;

// Prefix of every customers query, so one invalidation refreshes them all
export const adminCustomersQueryKey = ["admin", "customers"] as const;

// Newest first; admins aren't included
export function useAdminCustomers() {
  return useQuery({
    queryKey: adminCustomersQueryKey,
    queryFn: async () => {
      const { data } = await axios.get<Customer[]>(adminCustomersUrl, {
        withCredentials: true,
      });
      return data;
    },
  });
}

export function useAdminCustomer(id: string) {
  return useQuery({
    queryKey: [...adminCustomersQueryKey, id],
    queryFn: async () => {
      const { data } = await axios.get<CustomerDetail>(
        `${adminCustomersUrl}/${encodeURIComponent(id)}`,
        { withCredentials: true },
      );
      return data;
    },
    retry: false,
  });
}

export const blockReasons = [
  "Fake orders",
  "Offensive behaviour",
  "Misusing Sugar",
  "Other",
] as const;

// Blocking signs the customer out everywhere and stops them signing in
export function useBlockCustomer(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (block: { reason: string; note: string } | null) => {
      const url = `${adminCustomersUrl}/${encodeURIComponent(id)}/block`;
      if (block) await axios.post(url, block, { withCredentials: true });
      else await axios.delete(url, { withCredentials: true });
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: adminCustomersQueryKey }),
  });
}

// Removes a review with its photos, or only one photo when index is given
export function useRemoveReview(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      reviewId,
      index,
    }: {
      reviewId: number;
      index?: number;
    }) => {
      const photo = index === undefined ? "" : `/photos/${index}`;
      await axios.delete(
        `${adminCustomersUrl}/${encodeURIComponent(id)}/reviews/${reviewId}${photo}`,
        { withCredentials: true },
      );
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: adminCustomersQueryKey }),
  });
}

const shortDate = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

export function formatDate(date: string | null) {
  return date ? shortDate.format(new Date(date)) : "—";
}