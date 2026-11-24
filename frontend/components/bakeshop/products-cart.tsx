"use client";

import Image from "next/image";
import {
  IconArrowRight,
  IconMinus,
  IconPlus,
  IconShoppingBag,
  IconTrash,
} from "@tabler/icons-react";

import { useIsMobile } from "@/hooks/use-mobile";
import { peso } from "@/lib/products";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import type { ProductDetails } from "./products-details";

import { Checkbox } from "@/components/ui/checkbox";

export type CartItem = {
  product: ProductDetails;
  quantity: number;
  selected: boolean;
};

type ProductCartProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: CartItem[];
  onSelectionChange: (
    productId: ProductDetails["id"],
    selected: boolean,
  ) => void;
  onQuantityChange: (productId: ProductDetails["id"], quantity: number) => void;
  onRemove: (productId: ProductDetails["id"]) => void;
  onCheckout: (selectedItems: CartItem[]) => void;
};

export function ProductCart({
  open,
  onOpenChange,
  items,
  onSelectionChange,
  onQuantityChange,
  onRemove,
  onCheckout,
}: ProductCartProps) {
  const isMobile = useIsMobile();

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  const selectedItems = items.filter((item) => item.selected);
  const subtotal = selectedItems.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0,
  );

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      showSwipeHandle={isMobile}
      swipeDirection={isMobile ? "down" : "right"}
    >
      <DrawerTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            size="icon-lg"
            className="relative rounded-full"
            aria-label={`Open cart, ${itemCount} ${
              itemCount === 1 ? "item" : "items"
            }`}
          >
            <IconShoppingBag className="size-5!" stroke={1.5} />

            {itemCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground"
              >
                {itemCount > 99 ? "99+" : itemCount}
              </span>
            )}
          </Button>
        }
      />

      <DrawerContent className="flex flex-col overflow-hidden">
        <DrawerHeader className="shrink-0 gap-2 p-5 text-left sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <IconShoppingBag className="size-6 shrink-0" stroke={1.5} />

              <DrawerTitle className="text-xl font-semibold">
                Your cart
              </DrawerTitle>

              <Badge variant="secondary" className="shrink-0 rounded-full">
                {itemCount} {itemCount === 1 ? "item" : "items"}
              </Badge>
            </div>
          </div>

          <DrawerDescription className="text-xs">
            A little sweetness, ready to go.
          </DrawerDescription>
        </DrawerHeader>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:px-5 scrollbar-none [&::-webkit-scrollbar]:hidden">
          {items.length === 0 ? (
            <div className="flex min-h-100 flex-col items-center justify-center gap-3 text-center">
              <Image
                src="/images/empty-cart.png"
                alt=""
                width={200}
                height={100}
                className="h-auto w-56"
              />

              <p className="font-medium">Your cart is empty</p>
              <p className="max-w-60 text-xs text-muted-foreground">
                Add something sweet to get started.
              </p>
            </div>
          ) : (
            <ul className="divide-y">
              {items.map(({ product: itemProduct, quantity, selected }) => (
                <li key={itemProduct.id} className="flex gap-2 py-5 sm:gap-4">
                  <Checkbox
                    checked={selected}
                    onCheckedChange={(checked) =>
                      onSelectionChange(itemProduct.id, checked === true)
                    }
                    aria-label={`Select ${itemProduct.name} for checkout`}
                    className="shrink-0 self-center"
                  />
                  <div className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-muted sm:size-24">
                    <Image
                      src={itemProduct.image}
                      alt={itemProduct.name}
                      fill
                      sizes="96px"
                      className="object-cover"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold wrap-break-word sm:text-base">
                          {itemProduct.name}
                        </p>

                        <p className="mt-1 text-xs text-muted-foreground">
                          {peso.format(itemProduct.price)} each
                        </p>
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 shrink-0 rounded-full text-muted-foreground hover:text-destructive"
                        aria-label={`Remove ${itemProduct.name} from cart`}
                        onClick={() => onRemove(itemProduct.id)}
                      >
                        <IconTrash className="size-4" stroke={1.5} />
                      </Button>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <div
                        className="flex h-9 items-center rounded-full border"
                        role="group"
                        aria-label={`Quantity for ${itemProduct.name}`}
                      >
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-9 rounded-full"
                          aria-label={`Decrease ${itemProduct.name} quantity`}
                          disabled={quantity <= 1}
                          onClick={() =>
                            onQuantityChange(itemProduct.id, quantity - 1)
                          }
                        >
                          <IconMinus className="size-4" stroke={1.5} />
                        </Button>

                        <span className="min-w-6 text-center text-xs font-medium tabular-nums">
                          {quantity}
                        </span>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-9 rounded-full"
                          aria-label={`Increase ${itemProduct.name} quantity`}
                          disabled={quantity >= itemProduct.stock}
                          onClick={() =>
                            onQuantityChange(itemProduct.id, quantity + 1)
                          }
                        >
                          <IconPlus className="size-4" stroke={1.5} />
                        </Button>
                      </div>

                      <p className="text-sm font-semibold tabular-nums sm:text-base">
                        {peso.format(itemProduct.price * quantity)}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <DrawerFooter className="shrink-0 gap-3">
          {items.length > 0 && (
            <>
              <div className="border-t">
                <div className="flex text-xs items-center justify-between gap-4 font-semibold mt-2">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{peso.format(subtotal)}</span>
                </div>

                <p className="mt-1 text-xs text-muted-foreground">
                  Delivery fees calculated at checkout.
                </p>
              </div>

              <Button
                type="button"
                className="mt-2 w-full gap-3 rounded-full"
                disabled={selectedItems.length === 0}
                onClick={() => onCheckout(selectedItems)}
              >
                Proceed to Checkout
                <IconArrowRight className="size-5" stroke={1.5} />
              </Button>
            </>
          )}

          <DrawerClose
            render={
              <Button
                type="button"
                variant="outline"
                className="text-xs w-full rounded-full"
              >
                Continue shopping
              </Button>
            }
          />
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
