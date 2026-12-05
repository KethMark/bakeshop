import { useQuery } from "@tanstack/react-query";
import axios from "axios";

import { API_ORIGIN } from "@/lib/api-urls";
import type { MyReview } from "@/lib/reviews";

export type MyOrderItem = {
  productId: number;
  name: string;
  image: string;
  quantity: number;
  unitPrice: number;
  // The customer's review of this product, from any order
  myReview: MyReview | null;
};

export type MyOrder = {
  id: number;
  orderId: string;
  status: "In process" | "Done";
  paymentMethod: "gcash" | "cod" | "card";
  createdAt: string;
  total: number;
  delivery: {
    recipientName: string | null;
    street: string;
    barangay: string;
    city: string;
    province: string;
  } | null;
  items: MyOrderItem[];
};

export const myOrdersQueryKey = ["orders", "mine"] as const;

// Customers see "Delivered" where the admin sees "Done"
export const customerStatusLabel = {
  "In process": "In process",
  Done: "Delivered",
} as const;

export const paymentLabel = {
  cod: "Cash on delivery",
  gcash: "GCash",
  card: "Card",
} as const;

export function isDelivered(order: MyOrder) {
  return order.status === "Done";
}

// Products from delivered orders that the customer hasn't reviewed yet.
// Counted once each, since a product has one review per customer.
export function productsToRate(orders: MyOrder[]) {
  const ids = new Set<number>();

  for (const order of orders) {
    if (!isDelivered(order)) continue;
    for (const item of order.items) {
      if (!item.myReview) ids.add(item.productId);
    }
  }
  return ids.size;
}

// Newest first. Refreshes when the tab regains focus and every 60 seconds
// while the page is open, so "Done" from the admin shows up on its own.
export function useMyOrders(signedIn: boolean) {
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
    refetchInterval: 60_000,
  });
}