import {type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios, { isAxiosError } from "axios";

import type { Order } from "@/components/orders/schema";
import { API_ORIGIN } from "@/lib/api-urls";
import { adminCustomersQueryKey } from "@/lib/admin-customers";
import { adminOverviewQueryKey } from "@/lib/admin-overview";

const adminOrdersUrl = `${API_ORIGIN}/api/v1/admin/orders`;

export const adminOrdersQueryKey = ["admin", "orders"] as const;

export function adminOrderErrorMessage(error: unknown, fallback: string) {
  return (
    (isAxiosError<{ message?: string }>(error) &&
      error.response?.data.message) ||
    fallback
  );
}

export function useAdminOrders() {
  return useQuery({
    queryKey: adminOrdersQueryKey,
    queryFn: async () => {
      const { data } = await axios.get<Order[]>(adminOrdersUrl, {
        withCredentials: true,
      });
      return data;
    },
  });
}

export function useMarkOrderDone() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) => {
      await axios.patch(
        `${adminOrdersUrl}/${id}/status`,
        { status: "Done" },
        { withCredentials: true },
      );
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: adminOrdersQueryKey }),
        // The customer pages show order statuses and totals spent too
        queryClient.invalidateQueries({ queryKey: adminCustomersQueryKey }),
        queryClient.invalidateQueries({ queryKey: adminOverviewQueryKey }),
        refreshAfterOrderChange(queryClient),
      ]),
  });
}

export function refreshAfterOrderChange(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: adminOrdersQueryKey }),
    queryClient.invalidateQueries({ queryKey: adminCustomersQueryKey }),
    queryClient.invalidateQueries({ queryKey: adminOverviewQueryKey }),
  ]);
}
