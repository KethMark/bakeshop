import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

import { productsQueryKey } from "@/hooks/use-products";
import { API_ORIGIN } from "@/lib/api-urls";
import type { ProductFormEdit } from "@/lib/product-schema";
import type { Product } from "@/lib/products";

export type ProductApiError = {
  message?: string;
  field?: string;
  errors?: { field: string; message: string }[];
};

// Saves a product's name, category, price and description, plus a new photo if chosen
export function useUpdateProduct(id: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ image, ...fields }: ProductFormEdit) => {
      const { data } = await axios.patchForm<Product>(
        `${API_ORIGIN}/api/v1/products/${id}`,
        image ? { ...fields, image } : fields,
        { withCredentials: true },
      );
      return data;
    },
    retry: false,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: productsQueryKey }),
  });
}
