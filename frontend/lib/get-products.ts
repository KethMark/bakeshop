import axios from "axios";

import { API_ORIGIN } from "@/lib/api-urls";
import type { Product } from "@/lib/products";

export async function getProducts(): Promise<Product[]> {
  const { data } = await axios.get<Product[]>(`${API_ORIGIN}/api/v1/products`);
  return data;
}