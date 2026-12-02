"use client";

import Image from "next/image";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetTitle,
} from "@/components/ui/sheet";
import { IconShoppingBagPlus, IconX } from "@tabler/icons-react";
import { peso, type Product } from "@/lib/products";

export type ProductDetails = Product;

type ProductDetailsDrawerProps = {
  product: ProductDetails | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cannotAdd: boolean;
  onAddToCart: (product: ProductDetails) => void;
  onBuyNow: (product: ProductDetails) => void;
};

export function ProductDetailsDrawer({
  product,
  open,
  onOpenChange,
  onAddToCart,
  cannotAdd,
  onBuyNow,
}: ProductDetailsDrawerProps) {
  return (
    <Sheet open={open && product !== null} onOpenChange={onOpenChange}>
      {product && (
        <ProductDetailsContent
          product={product}
          cannotAdd={cannotAdd}
          onAddToCart={onAddToCart}
          onBuyNow={(selected) => {
            onOpenChange(false);
            onBuyNow(selected);
          }}
        />
      )}
    </Sheet>
  );
}

function ProductDetailsContent({
  product,
  cannotAdd,
  onAddToCart,
  onBuyNow,
}: {
  product: ProductDetails;
  cannotAdd: boolean;
  onAddToCart: (product: ProductDetails) => void;
  onBuyNow: (product: ProductDetails) => void;
}) {
  const isSoldOut = product.stock <= 0;

  return (
      <SheetContent
        side="right"
        showCloseButton={false}
        className="gap-0 overflow-hidden data-[side=right]:w-full data-[side=right]:sm:max-w-sm"
      >
        <SheetClose
          render={
            <Button
              type="button"
              variant="secondary"
              size="icon-sm"
              className="absolute top-4 right-4 z-10 rounded-full shadow-sm"
              aria-label="Close product details"
            >
              <IconX stroke={1.5} />
            </Button>
          }
        />

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain scrollbar-none [&::-webkit-scrollbar]:hidden">
          <div className="space-y-3 p-2">
            <div className="relative h-[28dvh] max-h-64 w-full overflow-hidden rounded-2xl">
              <Image
                src={product.image}
                alt={product.name}
                fill
                loading="eager"
                sizes="(min-width: 640px) 420px, 100vw"
                className="object-cover"
              />
            </div>

            <div className="space-y-2 px-2 pb-1">
              <SheetTitle className="text-base font-semibold leading-snug">
                {product.name}
              </SheetTitle>

              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                  {product.category}
                </p>

                <Badge
                  variant={isSoldOut ? "destructive" : "secondary"}
                  className="shrink-0 rounded-full text-xs font-medium"
                >
                  {isSoldOut ? "Sold out" : "In stock"}
                </Badge>
              </div>

              <p className="text-lg font-semibold tabular-nums">
                {peso.format(product.price)}
              </p>
            </div>

            <section className="space-y-2 rounded-2xl border p-3">
              <h4 className="text-sm font-medium">Description</h4>

              <p className="whitespace-pre-wrap text-xs leading-6 text-muted-foreground wrap-anywhere">
                {product.description}
              </p>
            </section>

            <dl className="grid grid-cols-2 divide-x rounded-2xl border bg-muted/40 p-3">
              <div className="pr-3">
                <dt className="text-xs text-muted-foreground">
                  Available stock
                </dt>
                <dd className="mt-1 text-base font-semibold tabular-nums">
                  {product.stock}
                </dd>
              </div>

              <div className="pl-3">
                <dt className="text-xs text-muted-foreground">Sold</dt>
                <dd className="mt-1 text-base font-semibold tabular-nums">
                  {product.sold}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <SheetFooter className="shrink-0 border-t bg-background p-3">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-11 shrink-0 rounded-full"
              aria-label={`Add ${product.name} to cart`}
              disabled={cannotAdd}
              onClick={() => onAddToCart(product)}
            >
              <IconShoppingBagPlus className="size-5" stroke={1.5} />
            </Button>

            <Button
              type="button"
              className="h-11 flex-1 rounded-full text-sm font-medium"
              disabled={isSoldOut}
              onClick={() => onBuyNow(product)}
            >
              {isSoldOut ? "Sold out" : "Buy now"}
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
  );
}