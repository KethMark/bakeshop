import {type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios, { isAxiosError } from "axios";

import type { Order, OrderStatus } from "@/components/orders/schema";
import { productsQueryKey } from "@/hooks/use-products";
import { API_ORIGIN } from "@/lib/api-urls";
import { adminCustomersQueryKey } from "@/lib/admin-customers";
import { adminOverviewQueryKey } from "@/lib/admin-overview";
import { adminRidersQueryKey } from "@/lib/admin-riders";
import { paidWith, paymentLabel } from "@/lib/my-orders";

const adminOrdersUrl = `${API_ORIGIN}/api/v1/admin/orders`;

export const adminOrdersQueryKey = ["admin", "orders"] as const;

// How an order is paid, under its amount. GCash and card orders only reach
// the shop once they're paid.
export function orderPaymentText({ paymentMethod, refunded, status }: Order) {
  if (paymentMethod === "cod") return paymentLabel.cod;
  if (refunded) return "Refunded";
  if (status === "Cancelled") return "Refund on the way";
  return `Paid with ${paidWith[paymentMethod]}`;
}

export function adminOrderErrorMessage(error: unknown, fallback: string) {
  return (
    (isAxiosError<{ message?: string }>(error) &&
      error.response?.data.message) ||
    fallback
  );
}

// The map asks for a refresh every 15 seconds to follow the riders
export function useAdminOrders(refetchInterval: number | false = false) {
  return useQuery({
    queryKey: adminOrdersQueryKey,
    queryFn: async () => {
      const { data } = await axios.get<Order[]>(adminOrdersUrl, {
        withCredentials: true,
      });
      return data;
    },
    refetchInterval,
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

// Picks who delivers one or more orders, or takes the rider off them
// (riderId null). All of them change, or none do.
export function useAssignRider() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      ids,
      riderId,
    }: {
      ids: number[];
      riderId: string | null;
    }) => {
      await axios.patch(
        `${adminOrdersUrl}/rider`,
        { ids, riderId },
        { withCredentials: true },
      );
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: adminOrdersQueryKey }),
        queryClient.invalidateQueries({ queryKey: adminRidersQueryKey }),
      ]),
  });
}

// The customer pages, the overview, and the riders page show order statuses
// and totals too. A cancelled order also puts its items back in stock.
export function refreshAfterOrderChange(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: adminRidersQueryKey }),
    queryClient.invalidateQueries({ queryKey: adminOrdersQueryKey }),
    queryClient.invalidateQueries({ queryKey: adminCustomersQueryKey }),
    queryClient.invalidateQueries({ queryKey: adminOverviewQueryKey }),
    queryClient.invalidateQueries({ queryKey: productsQueryKey }),
  ]);
}
