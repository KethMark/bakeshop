import axios from "axios";

import { API_ORIGIN } from "@/lib/api-urls";
import type { Product } from "@/lib/products";

// fresh skips the minute-long cache in front of the menu
export async function getProducts(fresh = false): Promise<Product[]> {
  const { data } = await axios.get<Product[]>(`${API_ORIGIN}/api/v1/products`, {
    params: fresh ? { fresh: 1 } : undefined,
  });
  return data;
}
export type AiSearchResult = {
  summary: string;
  picks: { productId: number; reason: string }[];
};

// Sugar reads what the customer needs ("chocolate cake for 10 under ₱1,000")
// and picks matching treats from the menu. Counts toward Sugar's limit.
export async function aiSearchProducts(query: string): Promise<AiSearchResult> {
  try {
    const { data } = await axios.post<AiSearchResult>(
      `${API_ORIGIN}/api/v1/products/ai-search`,
      { query },
      { withCredentials: true },
    );
    return data;
  } catch (error) {
    const message = axios.isAxiosError<{ message?: string }>(error)
      ? error.response?.data?.message
      : undefined;
    throw new Error(message ?? "Smart search isn't available right now.");
  }
}
