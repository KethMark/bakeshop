import {type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios, { isAxiosError } from "axios";

import type { Order, OrderStatus } from "@/components/orders/schema";
import { productsQueryKey } from "@/hooks/use-products";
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

export function useUpdateOrderStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, status }: { id: number; status: OrderStatus }) => {
      await axios.patch(
        `${adminOrdersUrl}/${id}/status`,
        { status },
        { withCredentials: true },
      );
    },
    onSettled: () => refreshAfterOrderChange(queryClient),
  });
}

// The customer pages and the overview show order statuses and totals too.
// A cancelled order also puts its items back in stock.
export function refreshAfterOrderChange(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: adminOrdersQueryKey }),
    queryClient.invalidateQueries({ queryKey: adminCustomersQueryKey }),
    queryClient.invalidateQueries({ queryKey: adminOverviewQueryKey }),
    queryClient.invalidateQueries({ queryKey: productsQueryKey }),
  ]);
}
