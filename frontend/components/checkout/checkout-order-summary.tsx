import { Button } from "@/components/ui/button";
import { peso } from "@/lib/products";

type CheckoutOrderSummaryProps = {
  subtotal: number;
  shippingFee: number | null;
};

export function CheckoutOrderSummary({
  subtotal,
  shippingFee,
}: CheckoutOrderSummaryProps) {
  const total = shippingFee === null ? null : subtotal + shippingFee;

  return (
    <section
      aria-label="Order summary"
      className="ml-auto flex w-full flex-col gap-4 pb-4 sm:max-w-xs"
    >
      <dl className="grid grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-2 text-sm">
        <dt className="text-muted-foreground">Product subtotal</dt>
        <dd className="text-right tabular-nums">{peso.format(subtotal)}</dd>

        <dt className="text-muted-foreground">Shipping fee</dt>
        <dd className="text-right tabular-nums">
          {shippingFee === null ? "Pending.." : peso.format(shippingFee)}
        </dd>

        <dt className="font-semibold">Total</dt>
        <dd className="text-right font-semibold tabular-nums">
          {total === null ? "Pending.." : peso.format(total)}
        </dd>
      </dl>

      <Button
        type="submit"
        variant="default"
        disabled={total === null}
        className="self-end"
        size="lg"
      >
        Place Order
      </Button>
    </section>
  );
}