"use client";

import { useRouter } from "next/navigation";

import { drawerToast } from "@/components/ui/toast";
import { useSession } from "@/lib/auth";
import { cartErrorMessage, useCart } from "@/lib/cart";
import type { Product } from "@/lib/products";

export function useShopActions() {
  const cart = useCart();
  const router = useRouter();
  const { data: session, isPending } = useSession();

  function sendGuestToLogin() {
    if (session || isPending) return false;

    router.push("/login");
    return true;
  }

  function quantityInCart(product: Product) {
    return (
      cart.items.find((item) => item.product.id === product.id)?.quantity ?? 0
    );
  }

  // message: for treats that take one; left out keeps the one in the cart
  async function addToCart(product: Product, quantity = 1, message?: string) {
    if (sendGuestToLogin()) return;

    try {
      await cart.addItem({ product, quantity, message });
      drawerToast.add({
        title: `${product.name} added to cart.`,
        type: "success",
        timeout: 3000,
      });
    } catch (error) {
      drawerToast.add({ title: cartErrorMessage(error), type: "warning" });
    }
  }

  function buyNow(product: Product, quantity = 1, message = "") {
    if (sendGuestToLogin()) return;

    const params = new URLSearchParams({ item: `${product.id}:${quantity}` });
    if (product.takesMessage && message.trim()) {
      params.append("message", `${product.id}:${message.trim()}`);
    }
    router.push(`/checkout?${params.toString()}`);
  }

  return { addToCart, buyNow, quantityInCart };
}
