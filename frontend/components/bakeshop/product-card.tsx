"use client";

import Link from "next/link";
import {
  IconCheck,
  IconHeart,
  IconHeartFilled,
  IconShoppingBagPlus,
} from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { useProducts } from "@/hooks/use-products";
import { toggleFavorite, useFavoriteIds } from "@/hooks/use-stored-ids";
import { isNewProduct, peso, type Product } from "@/lib/products";
import { cn } from "@/lib/utils";
import { ProductImage } from "./product-image";
import { StarRating } from "./star-rating";

// Whole amounts drop the ".00" (₱100); others keep the centavos (₱99.50)
export function formatPrice(value: number) {
  return Number.isInteger(value)
    ? peso.format(value).replace(/\.00$/, "")
    : peso.format(value);
}

export function Price({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  return (
    <p className={cn("shrink-0 text-lg font-semibold tabular-nums", className)}>
      {formatPrice(value)}
    </p>
  );
}

// The regular price, crossed out beside the lower price while a promo runs
export function RegularPrice({
  sale,
  className,
}: {
  sale: Product["sale"] | undefined;
  className?: string;
}) {
  if (!sale) return null;
  return (
    <s
      className={cn(
        "text-xs font-normal text-muted-foreground tabular-nums",
        className,
      )}
    >
      <span className="sr-only">Regular price </span>
      {formatPrice(sale.regularPrice)}
    </s>
  );
}

export function FavoriteButton({
  product,
  className,
}: {
  product: Pick<Product, "id" | "name">;
  className?: string;
}) {
  const isFavorite = useFavoriteIds().includes(product.id);
  const Icon = isFavorite ? IconHeartFilled : IconHeart;

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      className={cn(
        "rounded-full bg-background shadow-sm hover:bg-background",
        className,
      )}
      aria-label={`Favorite ${product.name}`}
      aria-pressed={isFavorite}
      onClick={() => toggleFavorite(product.id)}
    >
      <Icon
        className={cn("size-4", isFavorite && "text-destructive")}
        stroke={1.5}
      />
    </Button>
  );
}

type ProductCardProps = {
  product: Product;
  quantityInCart: number;
  onAddToCart: (product: Product) => void;
};

export function ProductCard({
  product,
  quantityInCart,
  onAddToCart,
}: ProductCardProps) {
  const isSoldOut = product.stock <= 0;
  const sale = isSoldOut ? null : product.sale;
  const { data: products = [] } = useProducts();
  const isNew = !isSoldOut && !sale && isNewProduct(product, products);
  const inCart = quantityInCart > 0;

  return (
    <article className="group relative flex w-full min-w-0 flex-col">
      <Link
        href={`/products/${product.id}`}
        className="flex flex-1 flex-col rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <div className="relative isolate aspect-square overflow-hidden rounded-xl bg-muted">
          <ProductImage
            src={product.image}
            loading="eager"
            alt=""
            sizes="(min-width: 1024px) 300px, (min-width: 640px) 33vw, 50vw"
            className={cn(
              "p-[17%] transition-transform duration-500 ease-out motion-safe:group-hover:-translate-y-1.5 motion-safe:group-hover:scale-105",
              isSoldOut && "opacity-70",
            )}
          />

          {isSoldOut && (
            <span className="absolute top-3 left-3 rounded-full bg-destructive px-2.5 py-0.5 text-[11px] leading-5 font-medium text-white">
              Sold out
            </span>
          )}
          {sale && (
            <span className="absolute top-3 left-3 rounded-full bg-brand-accent px-2.5 py-0.5 text-[11px] leading-5 font-semibold text-white shadow-sm">
              {sale.discount}% off
            </span>
          )}
          {isNew && (
            <span className="absolute top-3 left-3 rounded-full bg-background px-2.5 py-0.5 text-[11px] leading-5 font-semibold text-primary shadow-sm">
              New
            </span>
          )}
        </div>

        <h3
          title={product.name}
          className="mt-3 line-clamp-2 text-sm font-semibold wrap-anywhere sm:text-base xl:line-clamp-1"
        >
          {product.name}
        </h3>

        <div className="mt-1 min-h-5">
          {product.rating.count > 0 ? (
            <StarRating
              average={product.rating.average}
              count={product.rating.count}
            />
          ) : (
            <p className="text-xs text-muted-foreground">No reviews yet</p>
          )}
        </div>
      </Link>

      <div className="mt-2 flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
          <Price value={product.price} className="text-base sm:text-lg" />
          <RegularPrice sale={product.sale} className="sm:text-sm" />
        </div>

        <Button
          type="button"
          size="lg"
          className={cn(
            "h-9 shrink-0 rounded-full font-semibold sm:h-10",
            // Icon only on phones, icon and label from sm up
            "w-9 px-0 sm:w-auto sm:px-4",
            inCart
              ? "bg-primary text-primary-foreground hover:bg-primary/90"
              : "bg-accent text-primary hover:bg-primary hover:text-primary-foreground",
          )}
          aria-label={
            isSoldOut
              ? `${product.name} is sold out`
              : inCart
                ? `Add another ${product.name} to cart, ${quantityInCart} in cart`
                : `Add ${product.name} to cart`
          }
          disabled={quantityInCart >= product.stock}
          onClick={() => onAddToCart(product)}
        >
          {isSoldOut ? (
            <span className="text-xs sm:text-sm">Sold out</span>
          ) : inCart ? (
            <>
              <IconCheck className="hidden size-4 sm:block" stroke={2} />
              <span className="sm:hidden">{quantityInCart}</span>
              <span className="hidden sm:inline">In cart · {quantityInCart}</span>
            </>
          ) : (
            <>
              <IconShoppingBagPlus className="size-4.5" stroke={1.7} />
              <span className="hidden sm:inline">Add</span>
            </>
          )}
        </Button>
      </div>

      <FavoriteButton product={product} className="absolute top-3 right-3" />
    </article>
  );
}
