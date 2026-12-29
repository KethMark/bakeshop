import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios, { isAxiosError } from "axios";

import { API_ORIGIN } from "@/lib/api-urls";
import type { Product } from "@/lib/products";

export type CartItem = {
  product: Product;
  quantity: number;
  selected: boolean;
  // Message to write on the cake
  message: string | null;
};

type CartChanges = {
  productId: Product["id"];
  quantity?: number;
  selected?: boolean;
};

export const cartQueryKey = ["cart"] as const;

const cartApi = axios.create({
  baseURL: `${API_ORIGIN}/api/v1/cart`,
  withCredentials: true,
});

export function cartErrorMessage(error: unknown) {
  return (
    (isAxiosError<{ message?: string }>(error) &&
      error.response?.data.message) ||
    "Something went wrong with your cart."
  );
}

export function useCart() {
  const queryClient = useQueryClient();
  const scope = { id: "cart" }; // sends cart changes one at a time, in order

  const { data: items = [] } = useQuery({
    queryKey: cartQueryKey,
    queryFn: async () => {
      try {
        return (await cartApi.get<CartItem[]>("/")).data;
      } catch (error) {
        // Signed out, including when the session ended elsewhere (such as an
        // admin blocking the account): the cart is empty, not the last one seen
        if (isAxiosError(error) && error.response?.status === 401) return [];
        throw error;
      }
    },
    retry: false,
  });

  function setItems(change: (items: CartItem[]) => CartItem[]) {
    queryClient.setQueryData<CartItem[]>(cartQueryKey, (current = []) =>
      change(current),
    );
  }

  // If a change fails, get the real cart from the server again
  const reload = useCallback(
    () => queryClient.invalidateQueries({ queryKey: cartQueryKey }),
    [queryClient],
  );

  const add = useMutation({
    scope,
    // A message (empty for none) replaces the one in the cart; left out, as
    // from the menu's Add button, it stays
    mutationFn: async ({
      product,
      quantity,
      message,
    }: {
      product: Product;
      quantity: number;
      message?: string;
    }) =>
      (
        await cartApi.post<{ quantity: number }>("/items", {
          productId: product.id,
          quantity,
          ...(product.takesMessage && message !== undefined && { message }),
        })
      ).data,
    onSuccess: ({ quantity }, { product, message }) => {
      setItems((current) => {
        const existing = current.find((item) => item.product.id === product.id);

        return [
          {
            product,
            quantity,
            selected: existing?.selected ?? false,
            message:
              product.takesMessage && message !== undefined
                ? message.trim() || null
                : (existing?.message ?? null),
          },
          ...current.filter((item) => item.product.id !== product.id),
        ];
      });
    },
  });

  const update = useMutation({
    scope,
    mutationFn: async ({ productId, ...changes }: CartChanges) => {
      await cartApi.patch(`/items/${productId}`, changes);
    },
    // Update the screen right away
    onMutate: ({ productId, ...changes }) => {
      setItems((current) =>
        current.map((item) =>
          item.product.id === productId ? { ...item, ...changes } : item,
        ),
      );
    },
    onError: reload,
  });

  const remove = useMutation({
    scope,
    mutationFn: async (productId: Product["id"]) => {
      await cartApi.delete(`/items/${productId}`);
    },
    onMutate: (productId) => {
      setItems((current) =>
        current.filter((item) => item.product.id !== productId),
      );
    },
    onError: reload,
  });

  return {
    items,
    refreshCart: reload,
    addItem: add.mutateAsync,
    updateItem: update.mutateAsync,
    removeItem: remove.mutateAsync,
  };
}
