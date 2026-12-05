import type { Category, Product } from "@/lib/products";

export const categories: { value: string; label: Category }[] = [
  { value: "cakes", label: "Cakes" },
  { value: "cupcakes", label: "Cupcakes" },
  { value: "tarts", label: "Tarts" },
  { value: "seasonal", label: "Seasonal" },
];

export const categoryLinks = categories.map(({ value, label }) => ({
  href: `/?category=${value}`,
  label,
}));

export const shopLinks = [
  { href: "/?sort=sold", label: "Best Sellers" },
  { href: "/?sort=newest", label: "What’s New" },
];

export const priceRanges = [
  { value: "0-250", label: "Under ₱250", min: 0, max: 250 },
  { value: "250-500", label: "₱250 – ₱500", min: 250, max: 500 },
  { value: "500-1000", label: "₱500 – ₱1,000", min: 500, max: 1000 },
  { value: "1000-up", label: "₱1,000 and up", min: 1000, max: Infinity },
];

export const sortOptions = [
  { value: "newest", label: "Newest" },
  { value: "sold", label: "Best sellers" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
];

export const DEFAULT_SORT = "newest";

type Params = { get: (name: string) => string | null };

// Filters live in the URL so links, refresh, and back/forward all work
export function filterProducts(
  products: Product[],
  params: Params,
  favoriteIds: Product["id"][],
) {
  const category = params.get("category")?.toLowerCase();
  const price = priceRanges.find(({ value }) => value === params.get("price"));
  const inStockOnly = params.get("stock") === "in";
  const favoritesOnly = params.get("favorites") === "1";

  const matches = products.filter(
    (product) =>
      (!category || product.category.toLowerCase() === category) &&
      (!price || (product.price >= price.min && product.price < price.max)) &&
      (!inStockOnly || product.stock > 0) &&
      (!favoritesOnly || favoriteIds.includes(product.id)),
  );

  switch (params.get("sort")) {
    case "sold":
      return matches.sort((a, b) => b.sold - a.sold);
    case "price-asc":
      return matches.sort((a, b) => a.price - b.price);
    case "price-desc":
      return matches.sort((a, b) => b.price - a.price);
    default:
      return matches.sort((a, b) => b.id - a.id);
  }
}
