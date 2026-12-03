"use client";

import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { useShopActions } from "@/hooks/use-shop-actions";
import type { Product } from "@/lib/products";
import { ProductCard } from "./product-card";

export function ProductRow({
  title,
  products,
}: {
  title: string;
  products: Product[];
}) {
  const { addToCart, quantityInCart } = useShopActions();

  if (products.length === 0) return null;

  return (
    <section aria-label={title}>
      <h2 className="mb-6 text-xl font-bold sm:text-2xl">{title}</h2>

      <ScrollArea className="w-full">
        <ul className="flex gap-4 pb-8 sm:gap-6">
          {products.map((product) => (
            <li key={product.id} className="flex w-44 shrink-0 sm:w-72">
              <ProductCard
                product={product}
                quantityInCart={quantityInCart(product)}
                onAddToCart={(selected) => addToCart(selected)}
              />
            </li>
          ))}
        </ul>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </section>
  );
}
