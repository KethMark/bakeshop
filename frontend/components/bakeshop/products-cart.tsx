"use client";

import {
  IconArrowRight,
  IconMinus,
  IconPlus,
  IconShoppingBag,
  IconTrash,
} from "@tabler/icons-react";
import { peso, type Product } from "@/lib/products";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Checkbox } from "@/components/ui/checkbox";
import type { CartItem } from "@/lib/cart";
import { cn } from "@/lib/utils";
import { CakeMessage } from "./cake-message";
import { RegularPrice } from "./product-card";
import { ProductImage } from "./product-image";
import { EmptyBanner } from "./empty-banner";

type ProductCartProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: CartItem[];
  onSelectionChange: (productId: Product["id"], selected: boolean) => void;
  onQuantityChange: (productId: Product["id"], quantity: number) => void;
  onRemove: (productId: Product["id"]) => void;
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
  const cartItems = items.map((item) => {
    const quantity = Math.min(item.quantity, item.product.stock);

    return {
      ...item,
      quantity,
      selected: item.selected && quantity > 0,
      isSoldOut: item.product.stock <= 0,
      isReduced: quantity < item.quantity,
    };
  });

  const itemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const selectedItems = cartItems.filter((item) => item.selected);
  const subtotal = selectedItems.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0,
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className="relative size-10 rounded-full"
            aria-label={`Open cart, ${itemCount} ${
              itemCount === 1 ? "item" : "items"
            }`}
            title={`Cart (${itemCount} ${itemCount === 1 ? "item" : "items"})`}
          >
            <span className="relative">
              <IconShoppingBag className="size-5.5!" stroke={1.5} />

              {itemCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-2 -right-2.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground ring-2 ring-background"
                >
                  {itemCount > 99 ? "99+" : itemCount}
                </span>
              )}
            </span>
          </Button>
        }
      />

      <SheetContent
        side="right"
        className="gap-0 overflow-hidden data-[side=right]:w-full data-[side=right]:sm:max-w-sm"
      >
        <SheetHeader className="shrink-0 gap-2 p-5 text-left sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <IconShoppingBag className="size-6 shrink-0" stroke={1.5} />

              <SheetTitle className="text-xl font-semibold">
                Your cart
              </SheetTitle>

              <Badge variant="secondary" className="shrink-0 rounded-full">
                {itemCount} {itemCount === 1 ? "item" : "items"}
              </Badge>
            </div>
          </div>

          <SheetDescription className="text-xs">
            A little sweetness, ready to go.
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:px-5 scrollbar-none [&::-webkit-scrollbar]:hidden">
          {items.length === 0 ? (
            // "Continue shopping" in the footer is the way back to the shop
            <EmptyBanner
              className="mt-2"
              icon={<IconShoppingBag stroke={1.5} />}
              title="Your cart is empty"
              description="Add something sweet to get started."
            />
          ) : (
            <ul className="divide-y">
              {cartItems.map(
                ({
                  product: itemProduct,
                  quantity,
                  selected,
                  message,
                  isSoldOut,
                  isReduced,
                }) => (
                  <li key={itemProduct.id} className="flex gap-2 py-5 sm:gap-4">
                    <div className="flex shrink-0 items-center gap-2 self-start sm:gap-4">
                      <Checkbox
                        checked={selected}
                        disabled={isSoldOut}
                        onCheckedChange={(checked) =>
                          onSelectionChange(itemProduct.id, checked === true)
                        }
                        aria-label={`Select ${itemProduct.name} for checkout`}
                        className="shrink-0"
                      />

                      <div className="relative isolate size-20 shrink-0 overflow-hidden rounded-2xl bg-muted sm:size-24">
                        <ProductImage
                          src={itemProduct.image}
                          alt={itemProduct.name}
                          sizes="96px"
                          className="p-2"
                        />
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold wrap-break-word sm:text-base">
                            {itemProduct.name}
                          </p>

                          <p className="mt-1 text-xs text-muted-foreground">
                            {peso.format(itemProduct.price)} each{" "}
                            <RegularPrice sale={itemProduct.sale} />
                          </p>
                          <CakeMessage message={message} className="mt-1" />
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className={cn(
                            "size-8 shrink-0 rounded-full text-muted-foreground hover:text-destructive",
                            isSoldOut && "text-destructive",
                          )}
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

                        {isSoldOut && (
                          <p className="w-full text-xs font-medium text-destructive">
                            Sold out. Please remove this item.
                          </p>
                        )}

                        {isReduced && !isSoldOut && (
                          <p className="w-full text-xs text-destructive">
                            Only {itemProduct.stock} left.
                          </p>
                        )}
                      </div>
                    </div>
                  </li>
                ),
              )}
            </ul>
          )}
        </div>

        <SheetFooter className="shrink-0 gap-3">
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
                Proceed to checkout
                <IconArrowRight
                  data-icon="inline-end"
                  className="size-5"
                  stroke={1.5}
                />
              </Button>
            </>
          )}

          <SheetClose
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
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
