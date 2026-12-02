"use client";

import { useState } from "react";
import Link from "next/link";
import { IconBowlChopsticks, IconSearch } from "@tabler/icons-react";

import { Product } from "@/components/bakeshop/products";
import { ProductCart } from "@/components/bakeshop/products-cart";
import type { ProductDetails } from "@/components/bakeshop/products-details";
import { UserProfile } from "@/components/bakeshop/products-user-profile";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { toast, drawerToast } from "@/components/ui/toast";
import { useRouter } from "next/navigation";
import { cartErrorMessage, useCart } from "@/lib/cart";
import { useProducts } from "@/hooks/use-products";
import { StorefrontProductsSkeleton } from "@/components/skeletons/storefront-products-skeleton";

type AddToCartSource = "card" | "drawer";

export default function Home() {
  const cart = useCart();
  const [cartOpen, setCartOpen] = useState(false);
  const router = useRouter();

  async function handleAddToCart(
    product: ProductDetails,
    source: AddToCartSource = "card",
  ) {
    const notification = source === "drawer" ? drawerToast : toast;

    try {
      await cart.addItem(product);
      notification.add({
        title: `${product.name} added to cart.`,
        type: "success",
        timeout: 3000,
      });
    } catch (error) {
      notification.add({ title: cartErrorMessage(error), type: "warning" });
    }
  }

  function showCartError(error: unknown) {
    drawerToast.add({ title: cartErrorMessage(error), type: "warning" });
  }

  function handleSelectionChange(
    productId: ProductDetails["id"],
    selected: boolean,
  ) {
    cart.updateItem({ productId, selected }).catch(showCartError);
  }

  function handleQuantityChange(
    productId: ProductDetails["id"],
    quantity: number,
  ) {
    cart.updateItem({ productId, quantity }).catch(showCartError);
  }

  function handleRemoveFromCart(productId: ProductDetails["id"]) {
    cart.removeItem(productId).catch(showCartError);
  }

  async function handleBuyNow(product: ProductDetails) {
    try {
      const isInCart = cart.items.some(
        (item) => item.product.id === product.id,
      );
      if (!isInCart) await cart.addItem(product);

      // Select only this product
      const others = cart.items.filter(
        (item) => item.selected && item.product.id !== product.id,
      );

      await Promise.all([
        ...others.map((item) =>
          cart.updateItem({ productId: item.product.id, selected: false }),
        ),
        cart.updateItem({ productId: product.id, selected: true }),
      ]);

      setCartOpen(true);
    } catch (error) {
      toast.add({ title: cartErrorMessage(error), type: "warning" });
    }
  }

  const { data: products, isPending } = useProducts();

  return (
    <div className="mx-auto h-dvh w-full max-w-4xl">
      <div className="flex flex-col gap-4 px-2">
        <header className="sticky top-0 z-50 w-full bg-white py-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
            <Link href="/" className="flex shrink-0 items-center gap-2">
              <IconBowlChopsticks className="size-8!" stroke={1.5} />
              <span className="text-lg font-semibold">Sweet & Co.</span>
            </Link>

            <InputGroup className="order-3 h-9 rounded-full border border-border bg-transparent shadow-none sm:order-2 sm:ml-auto sm:max-w-md sm:flex-1 sm:basis-0">
              <InputGroupInput
                type="search"
                placeholder="Search treats…"
                aria-label="Search products"
              />
              <InputGroupAddon>
                <IconSearch stroke={1.5} />
              </InputGroupAddon>
            </InputGroup>

            <div className="order-2 ml-auto flex items-center gap-2 sm:order-3 sm:ml-0">
              <ProductCart
                open={cartOpen}
                onOpenChange={(open) => {
                  setCartOpen(open);
                  if (open) cart.refreshCart();
                }}
                items={cart.items}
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

        {isPending ? (
          <StorefrontProductsSkeleton />
        ) : (
          <Product
            onAddToCart={handleAddToCart}
            onBuyNow={handleBuyNow}
            cartItems={cart.items}
            products={products}          />
        )}
      </div>
    </div>
  );
}
