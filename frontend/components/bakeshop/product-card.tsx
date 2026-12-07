"use client";

import Link from "next/link";
import { IconHeart, IconHeartFilled } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { toggleFavorite, useFavoriteIds } from "@/hooks/use-stored-ids";
import { peso, type Product } from "@/lib/products";
import { cn } from "@/lib/utils";
import { ProductImage } from "./product-image";
import { StarRating } from "./star-rating";

export function Price({ value }: { value: number }) {
  return (
    <p className="shrink-0 tabular-nums text-lg">
      {peso.formatToParts(value).map(({ type, value: part }, index) => (
        <span
          key={index}
          className={cn(
            ["currency", "decimal", "fraction"].includes(type) &&
              "align-super text-[0.65em]",
          )}
        >
          {part}
        </span>
      ))}
    </p>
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

  return (
    <article className="group relative flex w-full min-w-0 flex-col">
      <Link
        href={`/products/${product.id}`}
        className="flex flex-1 flex-col rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <div className="relative isolate aspect-square overflow-hidden rounded-lg bg-muted">
          <ProductImage
            src={product.image}
            loading="eager"
            alt=""
            sizes="(min-width: 1024px) 300px, (min-width: 640px) 33vw, 50vw"
            className={cn(
              "p-[12%] transition-transform duration-500 ease-out motion-safe:group-hover:-translate-y-1.5 motion-safe:group-hover:scale-105",
              isSoldOut && "opacity-70",
            )}
          />

          {isSoldOut && (
            <span className="absolute top-3 left-3 rounded-full bg-destructive px-2 py-0.5 text-[10px] leading-4 font-medium text-white">
              Sold out
            </span>
          )}
        </div>

        <h3
          title={product.name}
          className="mt-3 line-clamp-2 text-sm font-semibold wrap-anywhere sm:text-base xl:line-clamp-1"
        >
          {product.name}
        </h3>
        <Price value={product.price} />

        <div className="mt-2">
          <StarRating
            average={product.rating.average}
            count={product.rating.count}
          />
        </div>
      </Link>

      <div className="pt-3">
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="h-10 rounded-full border-foreground px-5 font-semibold hover:border-primary hover:bg-primary hover:text-primary-foreground"
          aria-label={`Add ${product.name} to cart`}
          disabled={quantityInCart >= product.stock}
          onClick={() => onAddToCart(product)}
        >
          {isSoldOut ? "Sold out" : "Add to Cart"}
        </Button>
      </div>

      <FavoriteButton product={product} className="absolute top-3 right-3" />
    </article>
  );
}
