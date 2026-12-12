import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios, { isAxiosError } from "axios";

import { productsQueryKey } from "@/hooks/use-products";
import { API_ORIGIN } from "@/lib/api-urls";
import { bakePlanQueryKey } from "@/lib/bake-plan";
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

// Adds units to several products' stock, one after another, e.g. a day's
// bake. Stops at the first one that fails.
export function useRestockProducts() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (items: { id: number; quantity: number }[]) => {
      for (const item of items) await restockProduct(item.id, item.quantity);
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: productsQueryKey }),
        queryClient.invalidateQueries({ queryKey: bakePlanQueryKey }),
      ]),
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
