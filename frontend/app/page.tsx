"use client";

import { useState } from "react";
import Link from "next/link";
import { IconBowlChopsticks, IconSparkles2 } from "@tabler/icons-react";

import { Product } from "@/components/bakeshop/products";
import { ProductCart, type CartItem } from "@/components/bakeshop/products-cart";
import type { ProductDetails } from "@/components/bakeshop/products-details";
import { UserProfile } from "@/components/bakeshop/products-user-profile";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast, drawerToast } from "@/components/ui/toast";
import { useRouter } from "next/navigation";

type AddToCartSource = "card" | "drawer";

export default function Home() {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const router = useRouter();

  function handleAddToCart(
    product: ProductDetails,
    source: AddToCartSource = "card",
  ) {
    const notification = source === "drawer" ? drawerToast : toast;

    if (product.stock <= 0) {
      notification.add({
        title: `${product.name} is sold out.`,
        type: "warning",
      });
      return;
    }

    const existingItem = cartItems.find(
      (item) => item.product.id === product.id,
    );

    if (existingItem && existingItem.quantity >= product.stock) {
      notification.add({
        title: "Stock limit reached",
        description: `All available units of ${product.name} are already in your cart.`,
        type: "warning",
      });
      return;
    }

    setCartItems((items) => {
      const existing = items.find((item) => item.product.id === product.id);

      const updatedItem: CartItem = {
        product,
        quantity: Math.min((existing?.quantity ?? 0) + 1, product.stock),
        selected: existing?.selected ?? false,
      };

      return [
        updatedItem,
        ...items.filter((item) => item.product.id !== product.id),
      ];
    });

    notification.add({
      title: `${product.name} added to cart.`,
      type: "success",
      timeout: 3000,
    });
  }

  function handleSelectionChange(
    productId: ProductDetails["id"],
    selected: boolean,
  ) {
    setCartItems((items) =>
      items.map((item) =>
        item.product.id === productId ? { ...item, selected } : item,
      ),
    );
  }

  function handleBuyNow(product: ProductDetails) {
    if (product.stock <= 0) return;

    setCartItems((items) => {
      const existing = items.find((item) => item.product.id === product.id);

      const selectedItem: CartItem = {
        product,
        quantity: Math.min(existing?.quantity ?? 1, product.stock),
        selected: true,
      };

      const otherItems = items
        .filter((item) => item.product.id !== product.id)
        .map((item) => ({ ...item, selected: false }));

      return [selectedItem, ...otherItems];
    });

    setCartOpen(true);
  }

  function handleQuantityChange(
    productId: ProductDetails["id"],
    quantity: number,
  ) {
    setCartItems((currentItems) =>
      currentItems.map((item) =>
        item.product.id === productId
          ? {
              ...item,
              quantity: Math.max(1, Math.min(quantity, item.product.stock)),
            }
          : item,
      ),
    );
  }

  function handleRemoveFromCart(productId: ProductDetails["id"]) {
    setCartItems((currentItems) =>
      currentItems.filter((item) => item.product.id !== productId),
    );
  }

  return (
    <div className="mx-auto h-dvh w-full max-w-4xl">
      <div className="flex flex-col gap-4 px-2">
        <header className="sticky top-0 z-50 w-full bg-white py-4">
          <div className="flex flex-row items-center justify-between">
            <Link href="/" className="flex items-center gap-2">
              <IconBowlChopsticks className="size-8!" stroke={1.5} />
              <span className="text-lg font-semibold">Sweet & Co.</span>
            </Link>

            <Link
              href="/sugar"
              className={cn(
                buttonVariants({
                  size: "lg",
                  variant: "secondary",
                }),
                "ml-auto mr-2 flex items-center",
              )}
            >
              <IconSparkles2 className="size-5!" stroke={1.5} />
              Ask
            </Link>

            <div className="flex items-center gap-1">
              <ProductCart
                open={cartOpen}
                onOpenChange={setCartOpen}
                items={cartItems}
                onSelectionChange={handleSelectionChange}
                onQuantityChange={handleQuantityChange}
                onRemove={handleRemoveFromCart}
                onCheckout={(selectedItems) => {
                  if (selectedItems.length === 0) return;

                  const params = new URLSearchParams();

                  for (const { product, quantity } of selectedItems) {
                    params.append("item", `${product.id}:${quantity}`);
                  }

                  setCartOpen(false);
                  router.push(`/checkout?${params.toString()}`);
                }}
              />

              <UserProfile />
            </div>
          </div>
        </header>

        <Product onAddToCart={handleAddToCart} onBuyNow={handleBuyNow} />
      </div>
    </div>
  );
}
