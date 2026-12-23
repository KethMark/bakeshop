"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  IconMaximize,
  IconMinus,
  IconPackage,
  IconPlus,
  IconShoppingBagPlus,
  IconTruckDelivery,
} from "@tabler/icons-react";

import { ProductPageSkeleton } from "@/components/skeletons/storefront-products-skeleton";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { useProducts } from "@/hooks/use-products";
import { useShopActions } from "@/hooks/use-shop-actions";
import { rememberViewed, useRecentIds } from "@/hooks/use-stored-ids";
import type { Product } from "@/lib/products";
import { cn } from "@/lib/utils";
import { FavoriteButton, formatPrice, RegularPrice } from "./product-card";
import { ProductImage } from "./product-image";
import { ProductReviews } from "./product-reviews";
import { ProductRow } from "./product-row";
import { EmptyState, ProductsError } from "./products";
import { ProductsLink } from "./products-link";
import { StarRating } from "./star-rating";

const LOW_STOCK = 12;

export function ProductDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { data: products, isPending, refetch } = useProducts();
  const recentIds = useRecentIds();

  if (isPending) return <ProductPageSkeleton />;
  if (!products) return <ProductsError onRetry={() => refetch()} />;

  const product = products.find((item) => String(item.id) === id);

  if (!product) {
    return (
      <EmptyState
        title="We couldn't find that treat"
        description="It may have been removed from the menu."
        action={
          <Link
            href="/"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "rounded-full",
            )}
          >
            Back to shop
          </Link>
        }
      />
    );
  }

  const similar = products.filter(
    (item) => item.category === product.category && item.id !== product.id,
  );

  const recentlyViewed = recentIds.flatMap((recentId) => {
    const item = products.find((other) => other.id === recentId);
    return item && item.id !== product.id ? [item] : [];
  });

  return (
    <div className="flex flex-col gap-14">
      {/* The key resets the quantity when the product changes */}
      <ProductInfo key={product.id} product={product} />
      <ProductRow title="Similar items you might like" products={similar} />
      <ProductRow title="Recently viewed" products={recentlyViewed} />
    </div>
  );
}

function ProductInfo({ product }: { product: Product }) {
  const { addToCart, buyNow, quantityInCart } = useShopActions();
  const [requested, setRequested] = useState(1);
  const [message, setMessage] = useState("");

  useEffect(() => rememberViewed(product.id), [product.id]);

  const isSoldOut = product.stock <= 0;
  // Stock can drop while the page is open
  const quantity = Math.max(1, Math.min(requested, product.stock));
  const inCart = quantityInCart(product);
  const canAdd = inCart + quantity <= product.stock;

  return (
    <div>
      <Breadcrumb className="mb-6">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href="/" />}>Home</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator>/</BreadcrumbSeparator>
          <BreadcrumbItem>
            <BreadcrumbLink
              render={
                <ProductsLink
                  href={`/?category=${product.category.toLowerCase()}`}
                />
              }
            >
              {product.category}
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator>/</BreadcrumbSeparator>
          <BreadcrumbItem>
            <BreadcrumbPage className="font-semibold wrap-anywhere">
              {product.name}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="grid gap-8 md:grid-cols-2 md:grid-rows-[auto_1fr] lg:gap-x-16">
        <div className="relative isolate aspect-square overflow-hidden rounded-lg bg-muted md:col-start-1 md:row-start-1">
          <ProductImage
            src={product.image}
            alt={product.name}
            loading="eager"
            sizes="(min-width: 768px) 50vw, 100vw"
            className={cn("p-[10%]", isSoldOut && "opacity-70")}
          />

          <FavoriteButton
            product={product}
            className="absolute top-4 right-4"
          />

          <Dialog>
            <DialogTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  className="absolute right-4 bottom-4 size-10 rounded-full bg-background shadow-sm hover:bg-background"
                  aria-label={`View full image of ${product.name}`}
                />
              }
            >
              <IconMaximize className="size-4.5" stroke={1.5} />
            </DialogTrigger>

            <DialogContent className="w-fit max-w-[calc(100vw-2rem)] gap-3 overflow-hidden p-3 sm:max-w-[calc(100vw-2rem)]">
              <DialogTitle className="px-10 text-center">
                {product.name}
              </DialogTitle>
              <DialogDescription className="sr-only">
                Full product image without cropping.
              </DialogDescription>
              <div className="relative h-[60dvh] w-[calc(100vw-3.5rem)] max-w-3xl">
                <Image
                  src={product.image}
                  unoptimized
                  alt={product.name}
                  fill
                  sizes="(min-width: 800px) 768px, 100vw"
                  className="rounded-lg object-contain"
                />
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="flex max-w-lg flex-col gap-6 md:col-start-2 md:row-span-2 md:row-start-1">
          <div className="space-y-3">
            <h1 className="text-2xl font-bold wrap-anywhere sm:text-3xl">
              {product.name}
            </h1>
            <p className="text-sm whitespace-pre-wrap text-muted-foreground wrap-anywhere">
              {product.description}
            </p>
            <StarRating
              average={product.rating.average}
              count={product.rating.count}
            />
          </div>

          <Separator />

          <div>
            <p className="flex flex-wrap items-center gap-x-2 text-2xl font-semibold tabular-nums">
              {formatPrice(product.price)}
              <RegularPrice sale={product.sale} className="text-base" />
              {product.sale && (
                <span className="rounded-full bg-brand-accent px-2.5 py-0.5 text-xs leading-5 text-white">
                  {product.sale.discount}% off
                </span>
              )}
            </p>
            {product.sold > 0 && (
              <p className="mt-1 text-xs text-muted-foreground">
                {product.sold} sold
              </p>
            )}
          </div>

          <Separator />

          <div className="flex flex-wrap items-center gap-6">
            <div
              role="group"
              aria-label="Quantity"
              className="flex h-12 items-center rounded-full bg-secondary px-2"
            >
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                className="rounded-full"
                aria-label="Decrease quantity"
                disabled={quantity <= 1}
                onClick={() => setRequested(quantity - 1)}
              >
                <IconMinus className="size-4" stroke={2} />
              </Button>
              <span
                aria-live="polite"
                className="min-w-10 text-center font-medium tabular-nums"
              >
                {quantity}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                className="rounded-full"
                aria-label="Increase quantity"
                disabled={quantity >= product.stock}
                onClick={() => setRequested(quantity + 1)}
              >
                <IconPlus className="size-4" stroke={2} />
              </Button>
            </div>

            {isSoldOut ? (
              <p className="text-sm font-medium text-destructive">Sold out</p>
            ) : product.stock <= LOW_STOCK ? (
              <p className="text-sm">
                Only{" "}
                <span className="font-semibold text-brand-accent">
                  {product.stock} {product.stock === 1 ? "item" : "items"}
                </span>{" "}
                left!
                <br />
                Don&apos;t miss it
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                {product.stock} in stock
              </p>
            )}
          </div>

          {product.takesMessage && (
            <Field>
              <FieldLabel htmlFor="cake-message">
                Message on the cake
              </FieldLabel>
              <Input
                id="cake-message"
                placeholder="Happy birthday, Ana"
                maxLength={40}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                className="h-11"
              />
              <FieldDescription className="flex justify-between gap-3">
                <span>Optional. Leave it empty for no message.</span>
                <span className="tabular-nums">{message.length}/40</span>
              </FieldDescription>
            </Field>
          )}

          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-4">
              <Button
                type="button"
                className="h-12 rounded-full text-base"
                disabled={isSoldOut}
                onClick={() => buyNow(product, quantity, message)}
              >
                Buy now
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-12 rounded-full border-primary text-base text-primary hover:bg-primary hover:text-primary-foreground"
                disabled={!canAdd}
                onClick={() =>
                  // An empty box keeps a message already in the cart
                  addToCart(product, quantity, message.trim() || undefined)
                }
              >
                <IconShoppingBagPlus className="size-5" aria-hidden="true" />
                Add to cart
              </Button>
            </div>

            {!isSoldOut && !canAdd && (
              <p className="text-xs text-muted-foreground">
                You already have {inCart} of {product.stock} in your cart.
              </p>
            )}
          </div>

          <div className="divide-y rounded-xl border">
            <div className="flex gap-3 p-4">
              <IconTruckDelivery
                className="size-5 shrink-0 text-brand-accent"
                stroke={1.5}
              />
              <div>
                <p className="text-sm font-semibold">Delivery</p>
                <p className="text-xs text-muted-foreground">
                  The fee depends on your subtotal and is shown at checkout.
                </p>
              </div>
            </div>
            <div className="flex gap-3 p-4">
              <IconPackage
                className="size-5 shrink-0 text-brand-accent"
                stroke={1.5}
              />
              <div>
                <p className="text-sm font-semibold">Pay on delivery</p>
                <p className="text-xs text-muted-foreground">
                  Pay cash when your order arrives.
                </p>
              </div>
            </div>
          </div>
        </div>
        <div className="md:col-start-1 md:row-start-2 md:self-start">
          <ProductReviews product={product} />
        </div>
      </div>
    </div>
  );
}
