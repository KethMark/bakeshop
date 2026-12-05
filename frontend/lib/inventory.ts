import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios, { isAxiosError } from "axios";

import { productsQueryKey } from "@/hooks/use-products";
import { API_ORIGIN } from "@/lib/api-urls";
import type { Product } from "@/lib/products";

const productsUrl = `${API_ORIGIN}/api/v1/products`;

export function inventoryErrorMessage(error: unknown, fallback: string) {
  return (
    (isAxiosError<{ message?: string }>(error) &&
      error.response?.data?.message) ||
    fallback
  );
}

// Adds units to the product's current stock
export function useRestockProduct(id: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (quantity: number) => {
      const { data } = await axios.post<Pick<Product, "id" | "stock">>(
        `${productsUrl}/${id}/restock`,
        { quantity },
        { withCredentials: true },
      );
      return data;
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: productsQueryKey }),
  });
}

// Sets the product's full stock (its par level)
export function useUpdateParStock(id: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (parStock: number) => {
      const { data } = await axios.patch<Pick<Product, "id" | "parStock">>(
        `${productsUrl}/${id}/par-stock`,
        { parStock },
        { withCredentials: true },
      );
      return data;
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: productsQueryKey }),
  });
}