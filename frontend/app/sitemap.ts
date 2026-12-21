import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";

import { SITE_URL } from "@/lib/api-urls";
import { getProducts } from "@/lib/get-products";

// The menu, refreshed hourly. Without the backend the sitemap still lists the
// main pages.
async function menu() {
  "use cache";
  cacheLife("hours");

  try {
    return await getProducts();
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ["/", "/custom-cake", "/sugar", "/privacy", "/terms"];
  const products = await menu();

  return [
    ...pages.map((path) => ({ url: `${SITE_URL}${path}` })),
    ...products.map((product) => ({
      url: `${SITE_URL}/products/${product.id}`,
    })),
  ];
}
