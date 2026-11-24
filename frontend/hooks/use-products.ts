"use client"

import { useQuery } from "@tanstack/react-query";
import type { Product } from "@/lib/products";
import { getProducts } from "@/lib/get-products";

export const productsQueryKey = ["admin", "products"] as const;

export function useProducts() {
  return useQuery({
    queryKey: productsQueryKey,
    queryFn: async (): Promise<Product[]> => getProducts()
  });
}