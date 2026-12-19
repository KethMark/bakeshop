import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

import { productsQueryKey } from "@/hooks/use-products";
import { API_ORIGIN } from "@/lib/api-urls";
import type { ProductFormEdit } from "@/lib/product-schema";
import type { Product } from "@/lib/products";

type ProductApiError = {
  message?: string;
  field?: string;
  errors?: { field: string; message: string }[];
};

// The field problems the product API reported (for the add and edit forms),
// plus its overall message
export function productApiIssues(error: unknown) {
  const body = axios.isAxiosError<ProductApiError>(error)
    ? error.response?.data
    : undefined;

  const issues =
    body?.errors ??
    (body?.field && body.message
      ? [{ field: body.field, message: body.message }]
      : []);

  return {
    issues,
    // Field errors in the shape TanStack Form's setErrorMap takes
    fields: Object.fromEntries(
      issues.map(({ field, message }) => [field, { message }]),
    ),
    message: issues[0]?.message ?? body?.message,
  };
}

// Saves a product's name, category, price, description, allergens and diet
// tags, plus a new photo if chosen. The tag lists go as JSON text.
export function useUpdateProduct(id: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ image, ...values }: ProductFormEdit) => {
      const fields = {
        ...values,
        allergens: JSON.stringify(values.allergens),
        dietTags: JSON.stringify(values.dietTags),
        takesMessage:
          values.takesMessage === null ? undefined : String(values.takesMessage),
      };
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
