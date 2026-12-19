import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios, { isAxiosError } from "axios";

import { productsQueryKey } from "@/hooks/use-products";
import { API_ORIGIN } from "@/lib/api-urls";
import type { Product } from "@/lib/products";
import { weeklyReportQueryKey } from "@/lib/weekly-report";

const productsUrl = `${API_ORIGIN}/api/v1/products`;

export function inventoryErrorMessage(error: unknown, fallback: string) {
  return (
    (isAxiosError<{ message?: string }>(error) &&
      error.response?.data?.message) ||
    fallback
  );
}

async function restockProduct(id: number, quantity: number) {
  const { data } = await axios.post<Pick<Product, "id" | "stock">>(
    `${productsUrl}/${id}/restock`,
    { quantity },
    { withCredentials: true },
  );
  return data;
}

// Adds units to the product's current stock
export function useRestockProduct(id: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (quantity: number) => restockProduct(id, quantity),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: productsQueryKey }),
  });
}

// Sets the product's full stock (its par level). A weekly report's par level
// step shows done once it matches.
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
      Promise.all([
        queryClient.invalidateQueries({ queryKey: productsQueryKey }),
        queryClient.invalidateQueries({ queryKey: weeklyReportQueryKey }),
      ]),
  });
}
