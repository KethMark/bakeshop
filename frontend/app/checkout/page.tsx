export const instant = false;

import { buttonVariants } from "@/components/ui/button";
import Link from "next/link";
import { IconArrowNarrowLeft } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { CheckoutProducts } from "@/components/checkout/checkout-products";
import { CheckoutOrderSummary } from "@/components/checkout/checkout-order-summary";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { getProducts } from "@/lib/get-products";

type CheckoutPageProps = {
  searchParams: Promise<{ item?: string | string[] }>;
};

function calculateShippingFee(subtotal: number): number {
  if (subtotal >= 5000) return 150;
  if (subtotal >= 3000) return 100;
  return 50;
}

export default async function CheckoutPage({
  searchParams,
}: CheckoutPageProps) {
  const { item } = await searchParams;
  const entries = Array.isArray(item) ? item : item ? [item] : [];
  const products = entries.length > 0 ? await getProducts() : [];

  const selectedItems = entries.flatMap((entry) => {
    const match = /^(\d+):(\d+)$/.exec(entry);
    if (!match) return [];

    const product = products.find((p) => p.id === Number(match[1]));
    const quantity = Number(match[2]);

    if (!product || quantity < 1 || quantity > product.stock) return [];

    return [{ product, quantity }];
  });

  const subtotal = selectedItems.reduce(
    (sum, { product, quantity }) => sum + product.price * quantity,
    0,
  );

  return (
  <main>
    <div className="mx-auto h-dvh w-full max-w-4xl">
      <div className="flex flex-col gap-4 p-2">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center mt-2">
          <Link
            href="/"
            className={cn(
              buttonVariants({ variant: "default", size: "lg" }),
              "justify-self-start gap-0.5 rounded-md",
            )}
          >
            <IconArrowNarrowLeft stroke={1.5} />
            Back
          </Link>

          <span className="text-center text-lg font-semibold">
            Sweet & Co.
          </span>
        </div>

        <CheckoutForm
          orderSummary={
            selectedItems.length > 0 ? (
              <CheckoutOrderSummary
                subtotal={subtotal}
                shippingFee={calculateShippingFee(subtotal)}
              />
            ) : null
          }
        >
          <CheckoutProducts selectedItems={selectedItems} />
        </CheckoutForm>
      </div>
    </div>
  </main>
);
}
