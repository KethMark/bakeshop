"use client"

import { useQuery } from "@tanstack/react-query";
import type { Product } from "@/lib/products";
import { getProducts } from "@/lib/get-products";

export const productsQueryKey = ["admin", "products"] as const;

// The shop gets the menu from the API's Redis cache, up to a minute old.
// Admin pages (fresh), and any refresh after a change invalidated the list,
// skip the cache so the change shows right away.
export function useProducts({ fresh = false } = {}) {
  return useQuery({
    queryKey: productsQueryKey,
    queryFn: async ({ client }): Promise<Product[]> =>
      getProducts(
        fresh || client.getQueryState(productsQueryKey)?.isInvalidated === true,
      ),
  });
}
