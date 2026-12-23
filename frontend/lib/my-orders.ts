import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios, { isAxiosError } from "axios";

import { productsQueryKey } from "@/hooks/use-products";
import { API_ORIGIN } from "@/lib/api-urls";
import type { RiderPosition } from "@/lib/delivery-map";
import type { OrderStatus } from "@/lib/order-status";
import type { MyReview } from "@/lib/reviews";

export type MyOrderItem = {
  productId: number;
  name: string;
  // A custom cake shows the customer's photo (null without one) and can't
  // be rated
  customCake: boolean;
  image: string | null;
  quantity: number;
  unitPrice: number;
  // Message to write on the cake
  message: string | null;
  // The customer's review of this product, from any order
  myReview: MyReview | null;
};

export type MyOrder = {
  id: number;
  orderId: string;
  status: OrderStatus;
  paymentMethod: "gcash" | "cod" | "card";
  // null for cash on delivery
  payment: {
    paid: boolean;
    refunded: boolean;
    // PayMongo's page, while the order still waits for its payment
    checkoutUrl: string | null;
    // An unpaid order is cancelled after this
    payBy: string | null;
  } | null;
  createdAt: string;
  total: number;
  delivery: {
    recipientName: string | null;
    street: string;
    barangay: string;
    city: string;
    province: string;
    // null when the address had no map pin
    latitude: number | null;
    longitude: number | null;
    // When it left the shop
    outForDeliveryAt: string | null;
    // Who brings it, once the shop picks a rider. Their position is only
    // sent while the order is on its way.
    rider: { firstName: string; location: RiderPosition | null } | null;
    // The rider is about 500 m away; the customer got a text too
    riderNear: boolean;
  } | null;
  items: MyOrderItem[];
};

export const myOrdersQueryKey = ["orders", "mine"] as const;

export const paymentLabel = {
  cod: "Cash on delivery",
  gcash: "GCash",
  card: "Card",
} as const;

// In a sentence: "Paid with GCash"
export const paidWith = { cod: "cash", gcash: "GCash", card: "card" } as const;

export const payByTime = new Intl.DateTimeFormat("en-PH", {
  timeStyle: "short",
});

// "Paid with GCash" once it is, and the method on its own before
export function paymentText({ paymentMethod, payment }: MyOrder) {
  return payment?.paid
    ? `Paid with ${paidWith[paymentMethod]}`
    : paymentLabel[paymentMethod];
}

// GCash or card, and nothing paid yet: the shop doesn't have the order yet
export function isAwaitingPayment(order: MyOrder) {
  return !!order.payment && !order.payment.paid && !isCancelled(order);
}

export function isDelivered(order: MyOrder) {
  return order.status === "Done";
}

export function isCancelled(order: MyOrder) {
  return order.status === "Cancelled";
}

// Placed, baking, or on the way
export function isActive(order: MyOrder) {
  return !isDelivered(order) && !isCancelled(order);
}

// Products from delivered orders that the customer hasn't reviewed yet.
// Counted once each, since a product has one review per customer.
export function productsToRate(orders: MyOrder[]) {
  const ids = new Set<number>();

  for (const order of orders) {
    if (!isDelivered(order)) continue;
    for (const item of order.items) {
      if (!item.myReview && !item.customCake) ids.add(item.productId);
    }
  }
  return ids.size;
}

// Newest first. Refreshes when the tab regains focus and every 60 seconds
// while the page is open, so status changes from the shop show up on their own.
// Order tracking asks for every 15 seconds to follow the rider, and the page
// after paying asks more often until the payment is in.
export function useMyOrders(
  signedIn: boolean,
  refetchInterval: number | ((orders?: MyOrder[]) => number) = 60_000,
) {
  return useQuery({
    queryKey: myOrdersQueryKey,
    queryFn: async () => {
      const { data } = await axios.get<MyOrder[]>(
        `${API_ORIGIN}/api/v1/orders/mine`,
        { withCredentials: true },
      );
      return data;
    },
    enabled: signedIn,
    refetchOnWindowFocus: true,
    refetchInterval:
      typeof refetchInterval === "number"
        ? refetchInterval
        : (query) => refetchInterval(query.state.data),
  });
}
export function cancelOrderErrorMessage(error: unknown) {
  return (
    (isAxiosError<{ message?: string }>(error) &&
      error.response?.data.message) ||
    "Could not cancel your order. Please try again."
  );
}

// Possible only while the order is "In process"; the server checks
export function useCancelMyOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) => {
      await axios.post(
        `${API_ORIGIN}/api/v1/orders/${id}/cancel`,
        {},
        { withCredentials: true },
      );
    },
    // The status may have changed either way, and stock goes back on cancel
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: myOrdersQueryKey }),
        queryClient.invalidateQueries({ queryKey: productsQueryKey }),
      ]),
  });
}
