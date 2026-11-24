import axios from "axios";

import { productsUrl } from "@/lib/api-urls";
import type { Product } from "@/lib/products";

export async function getProducts(): Promise<Product[]> {
  const { data } = await axios.get<Product[]>(productsUrl);
  return data;
}