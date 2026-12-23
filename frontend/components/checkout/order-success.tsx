"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  IconCake,
  IconCash,
  IconCircleCheck,
  IconPrinter,
} from "@tabler/icons-react";

import { CakeMessage } from "@/components/bakeshop/cake-message";
import { formatPrice } from "@/components/bakeshop/product-card";
import { ProductImage } from "@/components/bakeshop/product-image";
import { BrandLogo } from "@/components/brand-logo";
import { myOrderHref } from "@/components/sugar/orders-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { useSession } from "@/lib/auth";
import {
  isCancelled,
  paymentLabel,
  useMyOrders,
  type MyOrder,
} from "@/lib/my-orders";
import { peso } from "@/lib/products";
import { cn } from "@/lib/utils";

const placedOn = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "long",
  timeStyle: "short",
});

export function OrderSuccess() {
  const orderId = useSearchParams().get("order");
  const { data: session } = useSession();
  const orders = useMyOrders(!!session);
  const found = orders.data?.find((order) => order.orderId === orderId);
  // Without it, the thank you and the other buttons still show
  const order = found && !isCancelled(found) ? found : undefined;

  return (
    <>
      <section className="relative flex flex-col items-center gap-4 rounded-xl bg-brand-banner px-5 pt-16 pb-8 text-center sm:py-10 print:hidden">
        {order && (
          <Button
            type="button"
            variant="outline"
            className="absolute top-4 right-4 rounded-full"
            onClick={() => window.print()}
          >
            <IconPrinter aria-hidden="true" />
            Print order
          </Button>
        )}

        <IconCircleCheck className="size-16 text-brand-caramel" stroke={1.5} />
        <div>
          <h1 className="text-2xl font-bold">Thank you for your order!</h1>
          {orderId && (
            <p className="mt-1 text-sm text-foreground/70">
              Order number:{" "}
              <span className="font-semibold text-foreground wrap-anywhere">
                {orderId}
              </span>
            </p>
          )}
        </div>

        <p className="flex items-center gap-2 rounded-full bg-background px-4 py-2 text-sm">
          <IconCash className="size-5 shrink-0 text-brand-caramel" />
          {order?.paymentMethod === "cod" ? (
            <span>
              Please prepare{" "}
              <span className="font-bold">{formatPrice(order.total)}</span> in
              cash
            </span>
          ) : (
            "Please prepare cash for when it arrives."
          )}
        </p>

        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href={orderId ? myOrderHref(orderId) : "/orders"}
            className={cn(buttonVariants(), "h-11 rounded-full px-6 text-base")}
          >
            Track my order
          </Link>
          <Link
            href="/"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "h-11 rounded-full px-6 text-base",
            )}
          >
            Continue shopping
          </Link>
        </div>
      </section>

      {order && <PrintedOrder order={order} />}
    </>
  );
}

// What "Print order" puts on paper; not shown on the page
function PrintedOrder({ order }: { order: MyOrder }) {
  const { delivery } = order;
  const subtotal = order.items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0,
  );

  return (
    <section className="hidden print:block">
      <div className="mb-6 border-b pb-4 text-sm">
        <BrandLogo className="mb-4 h-12" />
        <p className="font-semibold">Order {order.orderId}</p>
        <p>Placed {placedOn.format(new Date(order.createdAt))}</p>
      </div>

      <ul className="divide-y">
        {order.items.map((item) => (
          <li
            key={item.productId}
            className="flex break-inside-avoid items-center gap-4 py-4 first:pt-0"
          >
            <div className="relative isolate size-16 shrink-0 overflow-hidden rounded-lg bg-muted">
              {item.image ? (
                <ProductImage
                  src={item.image}
                  alt=""
                  loading="eager"
                  sizes="64px"
                  className={item.customCake ? "object-cover" : "p-1.5"}
                />
              ) : (
                <IconCake className="absolute inset-0 m-auto size-7 text-muted-foreground" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold wrap-anywhere">{item.name}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Quantity: {item.quantity}
              </p>
              <CakeMessage message={item.message} className="mt-0.5" />
            </div>
            <p className="shrink-0 font-semibold tabular-nums">
              {peso.format(item.unitPrice * item.quantity)}
            </p>
          </li>
        ))}
      </ul>

      <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-3 border-t pt-4 text-sm">
        <dt className="text-muted-foreground">Product subtotal</dt>
        <dd className="text-right tabular-nums">{peso.format(subtotal)}</dd>
        <dt className="text-muted-foreground">Shipping fee</dt>
        <dd className="text-right tabular-nums">
          {peso.format(order.total - subtotal)}
        </dd>
        <dt className="text-base font-semibold">Total</dt>
        <dd className="text-right text-base font-semibold tabular-nums">
          {peso.format(order.total)}
        </dd>
      </dl>

      <dl className="mt-5 grid grid-cols-2 gap-4 border-t pt-4 text-sm">
        {delivery && (
          <div>
            <dt className="font-semibold">Deliver to</dt>
            <dd className="mt-1 text-muted-foreground wrap-anywhere">
              {delivery.recipientName && (
                <span className="block">{delivery.recipientName}</span>
              )}
              {delivery.street}, {delivery.barangay}, {delivery.city},{" "}
              {delivery.province}
            </dd>
          </div>
        )}
        <div>
          <dt className="font-semibold">Payment</dt>
          <dd className="mt-1 text-muted-foreground">
            {paymentLabel[order.paymentMethod]}
          </dd>
        </div>
      </dl>
    </section>
  );
}
