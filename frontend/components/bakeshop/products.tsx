"use client";

import { useLayoutEffect } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";

import { StorefrontProductsSkeleton } from "@/components/skeletons/storefront-products-skeleton";
import { Button } from "@/components/ui/button";
import { useProducts } from "@/hooks/use-products";
import { useShopActions } from "@/hooks/use-shop-actions";
import { useFavoriteIds } from "@/hooks/use-stored-ids";
import { categories, filterProducts } from "@/lib/product-filters";
import { Hero } from "./hero";
import { ProductCard } from "./product-card";
import { ProductFilters } from "./product-filters";
import { scrollAfterProductsLink } from "./products-link";

export { categories }; // also used by the admin pages

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex min-h-80 flex-col items-center justify-center gap-3 text-center">
      <Image
        src="/images/empty-pastry-box.png"
        alt=""
        width={200}
        height={100}
        loading="eager"
        className="h-auto w-56"
      />
      <p className="text-xs text-muted-foreground">{message}</p>
    </div>
  );
}

export function ProductsError({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex min-h-80 flex-col items-center justify-center gap-3 text-center"
    >
      <p className="text-sm">Could not load our treats.</p>
      <Button type="button" className="rounded-full" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

export function Storefront() {
  const { data: products, isPending, refetch } = useProducts();
  const params = useSearchParams();
  const favoriteIds = useFavoriteIds();
  const { addToCart, quantityInCart } = useShopActions();

  useLayoutEffect(scrollAfterProductsLink, [params]);

  if (isPending) return <StorefrontProductsSkeleton />;
  if (!products) return <ProductsError onRetry={() => refetch()} />;

  const visible = filterProducts(products, params, favoriteIds);
  const category = categories.find(
    ({ value }) => value === params.get("category"),
  );

  return (
    <div className="flex flex-col gap-10">
      <Hero />

      <section
        data-products
        aria-label="Products"
        className="flex min-h-[calc(100dvh-8.5rem)] scroll-mt-34 flex-col gap-8 lg:min-h-[calc(100dvh-5.5rem)] lg:scroll-mt-22"
      >
        <ProductFilters />

        <h2 className="text-xl font-bold sm:text-2xl">
          {category?.label ?? "Treats"} For You!
        </h2>

        {visible.length === 0 ? (
          <EmptyState message="No treats match your filters." />
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
            {visible.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                quantityInCart={quantityInCart(product)}
                onAddToCart={(selected) => addToCart(selected)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
