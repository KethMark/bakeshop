"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import {
  IconCake,
  IconCash,
  IconCircleCheck,
  IconCircleX,
  IconClock,
  IconPrinter,
  IconRefresh,
  IconTruckDelivery,
} from "@tabler/icons-react";

import { CakeMessage } from "@/components/bakeshop/cake-message";
import { formatPrice } from "@/components/bakeshop/product-card";
import { ProductImage } from "@/components/bakeshop/product-image";
import { BrandLogo } from "@/components/brand-logo";
import { myOrderHref } from "@/components/sugar/orders-card";
import { CancelOrder } from "@/components/my-orders/order-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/lib/auth";
import {
  isAwaitingPayment,
  isCancelled,
  paidWith,
  payByTime,
  paymentText,
  useMyOrders,
  type MyOrder,
} from "@/lib/my-orders";
import { peso } from "@/lib/products";
import { cn } from "@/lib/utils";

const placedOn = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "long",
  timeStyle: "short",
});

// While PayMongo confirms the payment
const CHECK_PAYMENT_MS = 3_000;

export function OrderSuccess() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("order");
  // PayMongo sends the customer here with paid=1 after a payment, and without
  // it when they left its page
  const justPaid = searchParams.get("paid") === "1";
  const { data: session } = useSession();
  const orders = useMyOrders(!!session, (all) => {
    const order = all?.find((order) => order.orderId === orderId);
    return justPaid && order && isAwaitingPayment(order)
      ? CHECK_PAYMENT_MS
      : 60_000;
  });
  const found = orders.data?.find((order) => order.orderId === orderId);

  // Coming back from PayMongo, don't say thank you before knowing it's paid
  if (justPaid && !orders.data && !orders.isError) {
    return <Skeleton className="h-80 rounded-xl" />;
  }
  if (found && isAwaitingPayment(found)) {
    return justPaid ? (
      <PaymentPanel
        icon={<IconClock className="size-16 text-brand-caramel" stroke={1.5} />}
        title="Confirming your payment…"
        order={found}
      >
        <p className="max-w-md text-sm text-balance">
          This usually takes a few seconds. You can also leave this page: your
          order will show as paid on My orders.
        </p>
      </PaymentPanel>
    ) : (
      <PaymentPanel
        icon={<IconClock className="size-16 text-brand-caramel" stroke={1.5} />}
        title="Your payment didn't go through"
        order={found}
      >
        <p className="max-w-md text-sm text-balance">
          We haven&apos;t received a payment for this order.
          {found.payment?.payBy && (
            <>
              {" "}
              We&apos;re holding your treats until{" "}
              <span className="font-bold">
                {payByTime.format(new Date(found.payment.payBy))}
              </span>
              , so you can try again.
            </>
          )}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          {found.payment?.checkoutUrl && (
            <a
              href={found.payment.checkoutUrl}
              className={cn(
                buttonVariants(),
                "h-11 rounded-full px-6 text-base",
              )}
            >
              <IconRefresh className="size-4.5" aria-hidden="true" />
              Try again · {formatPrice(found.total)}
            </a>
          )}
          <CancelOrder
            order={found}
            className="h-11 bg-background px-6 text-base"
          />
        </div>
      </PaymentPanel>
    );
  }
  if (found?.payment && isCancelled(found)) {
    return (
      <PaymentPanel
        icon={
          <IconCircleX className="size-16 text-brand-caramel" stroke={1.5} />
        }
        title="This order was cancelled"
        order={found}
      >
        <p className="max-w-md text-sm text-balance">
          {found.payment.paid
            ? "Your payment is being sent back to you."
            : "It wasn't paid, so nothing will be baked or delivered."}
        </p>
        <Link
          href="/"
          className={cn(buttonVariants(), "h-11 rounded-full px-6 text-base")}
        >
          Continue shopping
        </Link>
      </PaymentPanel>
    );
  }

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
          {order?.payment ? (
            <IconCircleCheck className="size-5 shrink-0 text-green-600" />
          ) : (
            <IconCash className="size-5 shrink-0 text-brand-caramel" />
          )}
          {order?.payment ? (
            <span>
              Paid{" "}
              <span className="font-bold">{formatPrice(order.total)}</span> with{" "}
              {paidWith[order.paymentMethod]}. Nothing to pay on delivery.
            </span>
          ) : order?.paymentMethod === "cod" ? (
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
            <IconTruckDelivery className="size-4.5" aria-hidden="true" />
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

// An online order that isn't paid, or no longer an order
function PaymentPanel({
  icon,
  title,
  order,
  children,
}: {
  icon: ReactNode;
  title: string;
  order: MyOrder;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col items-center gap-4 rounded-xl bg-brand-banner px-5 py-10 text-center">
      {icon}
      <div role="status">
        <h1 className="text-2xl font-bold text-balance">{title}</h1>
        <p className="mt-1 text-sm text-foreground/70">
          Order number:{" "}
          <span className="font-semibold text-foreground wrap-anywhere">
            {order.orderId}
          </span>
        </p>
      </div>
      {children}
    </section>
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
            {paymentText(order)}
          </dd>
        </div>
      </dl>
    </section>
  );
}
