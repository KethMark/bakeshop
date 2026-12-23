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
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/lib/auth";
import {
  isCancelled,
  paymentLabel,
  useMyOrders,
  type MyOrder,
} from "@/lib/my-orders";
import {
  orderStatusInfo,
  orderSteps,
  type OrderStatus,
} from "@/lib/order-status";
import { peso } from "@/lib/products";
import { cn } from "@/lib/utils";

const placedOn = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "long",
  timeStyle: "short",
});

const stepNote: Partial<Record<OrderStatus, string>> = {
  "In process": "We got your order. You can cancel until we start baking.",
  Baking: "Our bakers make it fresh for you.",
  "Out for delivery": "Follow your rider on the map in My orders.",
};

export function OrderSuccess() {
  const orderId = useSearchParams().get("order");
  const { data: session, isPending: isSessionPending } = useSession();
  const orders = useMyOrders(!!session);
  const found = orders.data?.find((order) => order.orderId === orderId);
  // Without the details, the thank you and the buttons still show
  const order = found && !isCancelled(found) ? found : undefined;
  // Orders loaded before this one was placed don't have it yet
  const loading =
    !!orderId &&
    (isSessionPending || (!!session && !orders.isFetchedAfterMount));

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col items-center gap-4 rounded-xl bg-brand-banner px-5 py-8 text-center sm:py-10 print:hidden">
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

      {order ? (
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_24rem]">
          <OrderItems order={order} />
          <NextSteps order={order} />
        </div>
      ) : (
        loading && <Skeleton className="h-80 rounded-xl" />
      )}
    </div>
  );
}

function OrderItems({ order }: { order: MyOrder }) {
  const { delivery } = order;
  const subtotal = order.items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0,
  );

  return (
    <section className="rounded-xl border p-5 print:border-0 print:p-0">
      {/* Only on paper, in place of the site header */}
      <div className="mb-6 hidden border-b pb-4 text-sm print:block">
        <BrandLogo className="mb-4 h-12" />
        <p className="font-semibold">Order {order.orderId}</p>
        <p>Placed {placedOn.format(new Date(order.createdAt))}</p>
      </div>

      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Your order</h2>
        <Button
          type="button"
          variant="outline"
          className="rounded-full print:hidden"
          onClick={() => window.print()}
        >
          <IconPrinter aria-hidden="true" />
          Print order
        </Button>
      </div>

      <ul className="divide-y">
        {order.items.map((item) => (
          <li
            key={item.productId}
            className="flex break-inside-avoid items-center gap-3 py-4 first:pt-0 sm:gap-4"
          >
            <div className="relative isolate size-14 shrink-0 sm:size-16 overflow-hidden rounded-lg bg-muted">
              {item.image ? (
                <ProductImage
                  src={item.image}
                  alt=""
                  sizes="64px"
                  className={item.customCake ? "object-cover" : "p-1.5"}
                />
              ) : (
                <IconCake className="absolute inset-0 m-auto size-7 text-muted-foreground" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold wrap-anywhere sm:text-base">
                {item.name}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Quantity: {item.quantity}
              </p>
              <CakeMessage message={item.message} className="mt-0.5" />
            </div>
            <p className="shrink-0 text-sm font-semibold tabular-nums sm:text-base">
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

      <dl className="mt-5 grid gap-4 border-t pt-4 text-sm sm:grid-cols-2">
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

function NextSteps({ order }: { order: MyOrder }) {
  const currentStep = orderSteps.indexOf(order.status);

  return (
    <section className="rounded-xl border p-5 print:hidden">
      <h2 className="mb-4 text-lg font-bold">What happens next</h2>

      <ol>
        {orderSteps.map((step, index) => {
          const { icon: StepIcon, customerLabel, pill } = orderStatusInfo[step];
          const note =
            step === "Done" && order.paymentMethod === "cod"
              ? `Pay your rider ${formatPrice(order.total)} in cash.`
              : stepNote[step];

          return (
            <li
              key={step}
              aria-current={index === currentStep ? "step" : undefined}
              className="relative flex gap-3 pb-6 last:pb-0"
            >
              {index < orderSteps.length - 1 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-10 bottom-1 left-4.5 w-0.5 -translate-x-1/2 rounded-full",
                    index < currentStep ? "bg-primary" : "bg-border",
                  )}
                />
              )}
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-full border",
                  index === currentStep
                    ? pill
                    : index < currentStep
                      ? "border-primary bg-primary text-primary-foreground"
                      : "text-muted-foreground",
                )}
              >
                <StepIcon className="size-5" aria-hidden="true" />
              </span>
              <div className="text-sm">
                <p className="font-semibold">{customerLabel}</p>
                {note && <p className="mt-0.5 text-muted-foreground">{note}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
