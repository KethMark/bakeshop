import { IconLock } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { peso } from "@/lib/products";

type CheckoutOrderSummaryProps = {
  subtotal: number;
  shippingFee: number;
  isPlacing: boolean;
  payOnline: boolean;
};

export function CheckoutOrderSummary({
  subtotal,
  shippingFee,
  isPlacing,
  payOnline,
}: CheckoutOrderSummaryProps) {
  return (
    <section
      aria-label="Order total"
      className="flex flex-col gap-5 border-t pt-5"
    >
      <dl className="grid grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-3 text-sm">
        <dt className="text-muted-foreground">Product subtotal</dt>
        <dd className="text-right tabular-nums">{peso.format(subtotal)}</dd>

        <dt className="text-muted-foreground">Shipping fee</dt>
        <dd className="text-right tabular-nums">{peso.format(shippingFee)}</dd>

        <dt className="text-base font-semibold">Total</dt>
        <dd className="text-right text-base font-semibold tabular-nums">
          {peso.format(subtotal + shippingFee)}
        </dd>
      </dl>

      <Button
        type="submit"
        className="h-11 w-full rounded-full text-base"
        disabled={isPlacing}
      >
        {payOnline && !isPlacing && (
          <IconLock className="size-4.5" aria-hidden="true" />
        )}
        {isPlacing
          ? "Placing order…"
          : payOnline
            ? `Pay ${peso.format(subtotal + shippingFee)}`
            : "Place order"}
      </Button>
      {payOnline && (
        <p className="-mt-2 text-center text-xs text-balance text-muted-foreground">
          You&apos;ll pay on PayMongo&apos;s secure page, then come back here.
        </p>
      )}
    </section>
  );
}
