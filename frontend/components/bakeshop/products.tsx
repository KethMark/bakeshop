"use client";

import {
  useEffect,
  useLayoutEffect,
  useState,
  type ComponentProps,
} from "react";
import { IconArrowUp } from "@tabler/icons-react";
import { useSearchParams } from "next/navigation";

import { StorefrontProductsSkeleton } from "@/components/skeletons/storefront-products-skeleton";
import { Button, buttonVariants } from "@/components/ui/button";
import { useProducts } from "@/hooks/use-products";
import { useShopActions } from "@/hooks/use-shop-actions";
import { useFavoriteIds } from "@/hooks/use-stored-ids";
import { categories, filterProducts } from "@/lib/product-filters";
import { usePromos } from "@/lib/promos";
import { cn } from "@/lib/utils";
import { EmptyBanner } from "./empty-banner";
import { Hero } from "./hero";
import { ProductCard } from "./product-card";
import { ProductFilters } from "./product-filters";
import {
  ProductsLink,
  scrollAfterProductsLink,
  scrollToProducts,
} from "./products-link";

export { categories }; // also used by the admin pages

// Treats shown at first and added by each "Load more": five rows of four
const PAGE_SIZE = 20;

export function EmptyState(props: ComponentProps<typeof EmptyBanner>) {
  return <EmptyBanner {...props} />;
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

// Shown once the product heading is scrolled away, above the Sugar button
function BackToTop() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const update = () => {
      const top = document
        .querySelector("[data-products]")
        ?.getBoundingClientRect().top;
      setShow(top !== undefined && top < 0);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  if (!show) return null;

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label="Back to top of treats"
      title="Back to top of treats"
      className="fixed right-5 bottom-20 z-40 size-10 rounded-full bg-background shadow-md sm:right-7 sm:bottom-22"
      onClick={() => {
        const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
        scrollToProducts({
          behavior: reduceMotion.matches ? "auto" : "smooth",
        });
      }}
    >
      <IconArrowUp className="size-5" stroke={1.5} />
    </Button>
  );
}

export function Storefront() {
  const { data: products, isPending, refetch } = useProducts();
  const { data: promos = [], isFetched: promosReady } = usePromos();
  const params = useSearchParams();
  const favoriteIds = useFavoriteIds();
  const { addToCart, quantityInCart } = useShopActions();
  const [shown, setShown] = useState({ filters: "", count: PAGE_SIZE });

  useLayoutEffect(scrollAfterProductsLink, [params]);

  // Waits for the promos too, so the banner doesn't change after it shows.
  // isFetched also turns true when they can't load, so the shop still opens.
  if (isPending || !promosReady) return <StorefrontProductsSkeleton />;
  if (!products) return <ProductsError onRetry={() => refetch()} />;

  const visible = filterProducts(products, params, favoriteIds);
  // Another category, price, sort or favorites filter starts again at 20
  const filters = params.toString();
  const count = shown.filters === filters ? shown.count : PAGE_SIZE;
  const category = categories.find(
    ({ value }) => value === params.get("category"),
  );

  return (
    <div className="flex flex-col gap-10">
      <Hero products={products} promos={promos} />

      <section
        data-products
        aria-label="Products"
        className="flex min-h-[calc(100dvh-8.5rem)] scroll-mt-34 flex-col gap-8 lg:min-h-[calc(100dvh-5.5rem)] lg:scroll-mt-22"
      >
        <div className="flex flex-col gap-4">
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
            {category?.label ?? "Treats"} for you
          </h2>

          <ProductFilters />
        </div>

        {visible.length === 0 ? (
          <EmptyState
            title="No treats match your filters"
            description="Try another category or price, or see everything we bake."
            action={
              // Clears the filters and stays at the product list
              <ProductsLink
                href="/"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "rounded-full",
                )}
              >
                Browse all
              </ProductsLink>
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-4 lg:gap-x-8">
              {visible.slice(0, count).map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  quantityInCart={quantityInCart(product)}
                  onAddToCart={(selected) => addToCart(selected)}
                />
              ))}
            </div>

            {visible.length > count && (
              <div className="flex flex-col items-center gap-3">
                <p className="text-xs text-muted-foreground">
                  Showing {count} of {visible.length} treats
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-full"
                  onClick={() => setShown({ filters, count: count + PAGE_SIZE })}
                >
                  Load more
                </Button>
              </div>
            )}

            {/* Only after "Load more" has added treats */}
            {count > PAGE_SIZE && <BackToTop />}
          </>
        )}
      </section>
    </div>
  );
}
