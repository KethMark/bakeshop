"use client";

import Image from "next/image";

import { useIsMobile } from "@/hooks/use-mobile";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerFooter,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import React from "react";
import { IconShoppingBagPlus  } from "@tabler/icons-react";

import type { products } from "@/lib/products";

export type ProductDetails = (typeof products)[number];

type ProductDetailsDrawerProps = {
  product: ProductDetails;
  onAddToCart: (product: ProductDetails) => void;
  onBuyNow: (product: ProductDetails) => void;
};

const peso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
});

export function ProductDetailsDrawer({
  product,
  onAddToCart,
  onBuyNow,
}: ProductDetailsDrawerProps) {
  const [open, setOpen] = React.useState(false);
  const isMobile = useIsMobile();
  const isSoldOut = product.stock <= 0;

  return (
    <Drawer
      open={open}
      onOpenChange={setOpen}
      showSwipeHandle={isMobile}
      swipeDirection={isMobile ? "down" : "right"}
    >
      <DrawerTrigger
        render={
          <Button variant="default" className="w-full text-xs">
            View Details
          </Button>
        }
      />
      <DrawerContent className="flex min-h-0 flex-col overflow-hidden">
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
              <DrawerTitle className="text-base font-semibold leading-snug">
                {product.name}
              </DrawerTitle>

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

        <DrawerFooter className="shrink-0 border-t bg-background p-3">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-11 shrink-0 rounded-full"
              aria-label={`Add ${product.name} to cart`}
              disabled={isSoldOut}
              onClick={() => onAddToCart(product)}
            >
              <IconShoppingBagPlus  className="size-5" stroke={1.5} />
            </Button>

            <Button
              type="button"
              className="h-11 flex-1 rounded-full text-sm font-medium"
              disabled={isSoldOut}
              onClick={() => {
                setOpen(false);
                onBuyNow(product);
              }}
            >
              {isSoldOut ? "Sold out" : "Buy now"}
            </Button>
          </div>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
