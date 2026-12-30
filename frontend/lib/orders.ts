import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios, { isAxiosError } from "axios";

import { productsQueryKey } from "@/hooks/use-products";
import { API_ORIGIN } from "@/lib/api-urls";
import { cartQueryKey } from "@/lib/cart";
import { myOrdersQueryKey } from "@/lib/my-orders";
import type { Product } from "@/lib/products";

export type OrderLine = {
  productId: Product["id"];
  quantity: number;
  // Message to write on the cake; null for none
  message: string | null;
};

type NewOrder = {
  items: OrderLine[];
  addressId: number;
  // The total shown, so the order isn't placed if a price just changed
  total: number;
  paymentMethod: string;
};

export function orderErrorMessage(error: unknown) {
  return (
    (isAxiosError<{ message?: string }>(error) &&
      error.response?.data.message) ||
    "Could not place your order. Please try again."
  );
}

export function usePlaceOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    // checkoutUrl is where to pay, for GCash and card
    mutationFn: async (order: NewOrder) =>
      (
        await axios.post<{ orderId: string; checkoutUrl?: string }>(
          `${API_ORIGIN}/api/v1/orders`,
          order,
          { withCredentials: true },
        )
      ).data,
    // Checkout says why, if it's an order limit
    onError: () =>
      queryClient.invalidateQueries({ queryKey: myOrdersQueryKey }),
    // Stock and cart may have changed whether or not the order went through
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: cartQueryKey });
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}
