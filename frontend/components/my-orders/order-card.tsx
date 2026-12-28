"use client";

import { useState } from "react";
import Link from "next/link";
import { IconCake, IconMapPin, IconStar } from "@tabler/icons-react";

import { CakeMessage } from "@/components/bakeshop/cake-message";
import { ProductImage } from "@/components/bakeshop/product-image";
import { Stars } from "@/components/bakeshop/star-rating";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { drawerToast } from "@/components/ui/toast";
import {
  cancelOrderErrorMessage,
  isAwaitingPayment,
  isCancelled,
  isDelivered,
  paidWith,
  payByTime,
  paymentText,
  useCancelMyOrder,
  type MyOrder,
  type MyOrderItem,
} from "@/lib/my-orders";
import { canCustomerCancel, orderStatusInfo } from "@/lib/order-status";
import { peso } from "@/lib/products";
import { cn } from "@/lib/utils";

import { OrderTracking } from "./order-tracking";

// Longer orders show this many items until "Show N more" is clicked
const ITEMS_SHOWN = 3;

const placedAt = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

type OrderCardProps = {
  order: MyOrder;
  onRate: (item: MyOrderItem) => void;
};

export function OrderCard({ order, onRate }: OrderCardProps) {
  const [expanded, setExpanded] = useState(false);
  const delivered = isDelivered(order);
  const cancelled = isCancelled(order);
  const awaitingPayment = isAwaitingPayment(order);
  const status = orderStatusInfo[order.status];
  const StatusIcon = status.icon;
  const hidden = order.items.length - ITEMS_SHOWN;
  const items = expanded ? order.items : order.items.slice(0, ITEMS_SHOWN);
  const { delivery } = order;

  return (
    <article
      id={order.orderId}
      aria-labelledby={`order-${order.id}`}
      className="scroll-mt-32 rounded-xl border bg-background p-4 sm:p-5"
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            id={`order-${order.id}`}
            className="text-sm font-semibold wrap-anywhere"
          >
            {order.orderId}
          </h2>
          <p className="text-xs text-muted-foreground">
            {placedAt.format(new Date(order.createdAt))} · {paymentText(order)}
          </p>
        </div>

        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
            status.pill,
          )}
        >
          <StatusIcon className="size-3.5" aria-hidden="true" />
          {awaitingPayment ? "Waiting for payment" : status.customerLabel}
        </span>
      </header>

      {delivery?.riderNear && delivery.rider && (
        <p
          role="status"
          className="mt-3 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-900 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200"
        >
          <span className="font-semibold">
            {delivery.rider.firstName} is almost there.
          </span>{" "}
          {order.paymentMethod === "cod"
            ? `Please get ready to pay ${peso.format(order.total)} in cash.`
            : "Please get ready to receive your order."}
        </p>
      )}

      {order.status === "Out for delivery" && delivery && (
        <OrderTracking order={order} delivery={delivery} />
      )}

      <ul className="mt-3 divide-y border-t">
        {items.map((item) => (
          <OrderItemRow
            key={item.productId}
            item={item}
            delivered={delivered}
            cancelled={cancelled}
            onRate={() => onRate(item)}
          />
        ))}
      </ul>

      {hidden > 0 && (
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto px-0 text-xs"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Show less" : `Show ${hidden} more`}
        </Button>
      )}

      <footer className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t pt-3 text-xs">
        {delivery && (
          <p className="flex min-w-0 items-start gap-1 text-muted-foreground">
            <IconMapPin
              className="mt-px size-3.5 shrink-0"
              aria-hidden="true"
            />
            <span className="wrap-anywhere">
              {delivery.recipientName && `${delivery.recipientName} · `}
              {delivery.street}, {delivery.barangay}, {delivery.city}
            </span>
          </p>
        )}
        <p
          className={cn(
            "ml-auto font-semibold tabular-nums",
            cancelled && "text-muted-foreground line-through",
          )}
        >
          Total {peso.format(order.total)}
        </p>
      </footer>

      {cancelled && order.payment && (
        <p className="mt-3 border-t pt-3 text-xs text-muted-foreground">
          {!order.payment.paid
            ? "This order wasn't paid, so nothing was baked or delivered."
            : order.payment.refunded
              ? `We sent ${peso.format(order.total)} back to your ${paidWith[order.paymentMethod]}. ${
                  order.paymentMethod === "gcash"
                    ? "It can take up to 24 hours to show."
                    : "It can take up to 30 days to show."
                }`
              : `Your ${peso.format(order.total)} refund is on the way.`}
        </p>
      )}

      {canCustomerCancel(order.status) && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
          <p className="text-xs text-muted-foreground">
            {awaitingPayment && order.payment?.payBy
              ? `Pay by ${payByTime.format(new Date(order.payment.payBy))} to keep this order.`
              : "You can cancel until we start baking."}
          </p>
          <div className="ml-auto flex gap-2">
            <CancelOrder order={order} />
            {awaitingPayment && order.payment?.checkoutUrl && (
              <a
                href={order.payment.checkoutUrl}
                className={cn(
                  buttonVariants({ size: "sm" }),
                  "rounded-full text-xs",
                )}
              >
                Pay {peso.format(order.total)}
              </a>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

// The button and its "are you sure?", shown until the bakers start
export function CancelOrder({
  order,
  className,
}: {
  order: MyOrder;
  className?: string;
}) {
  const cancel = useCancelMyOrder();
  const [open, setOpen] = useState(false);

  async function handleCancel() {
    try {
      await drawerToast.promise(cancel.mutateAsync(order.id), {
        loading: { title: `Cancelling ${order.orderId}...` },
        success: { title: `${order.orderId} cancelled.` },
        error: (error: unknown) => ({ title: cancelOrderErrorMessage(error) }),
      });
      setOpen(false);
    } catch {
      // The toast says what went wrong. The order list refreshes, so if the
      // shop already started baking, this button goes away.
      setOpen(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={cn("shrink-0 rounded-full text-xs", className)}
        onClick={() => setOpen(true)}
      >
        Cancel order
      </Button>

      <AlertDialog
        open={open}
        onOpenChange={(next) => {
          if (!cancel.isPending) setOpen(next);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel {order.orderId}?</AlertDialogTitle>
            <AlertDialogDescription>
              We won&apos;t bake or deliver this order. You can&apos;t undo
              this, but you can always order again.
              {order.payment?.paid &&
                ` We'll send your ${peso.format(order.total)} back.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancel.isPending}>
              Keep order
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleCancel}
              disabled={cancel.isPending}
            >
              Cancel order
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

type OrderItemRowProps = {
  item: MyOrderItem;
  delivered: boolean;
  cancelled: boolean;
  onRate: () => void;
};

function OrderItemRow({
  item,
  delivered,
  cancelled,
  onRate,
}: OrderItemRowProps) {
  const href = `/products/${item.productId}`;

  if (item.customCake) return <CustomCakeRow item={item} />;

  return (
    <li className="flex items-center gap-3 py-3">
      {/* Photo and name lead back to the product, to order it again */}
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden="true"
        className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-muted"
      >
        <ProductImage
          src={item.image ?? ""}
          alt=""
          sizes="48px"
          className="p-1"
        />
      </Link>

      <div className="min-w-0 flex-1">
        <Link
          href={href}
          className="line-clamp-2 text-sm font-medium wrap-anywhere hover:underline"
        >
          {item.name}
        </Link>
        <p className="text-xs text-muted-foreground tabular-nums">
          ×{item.quantity} · {peso.format(item.unitPrice * item.quantity)}
        </p>
        <CakeMessage message={item.message} />
      </div>

      <div className="flex shrink-0 flex-col items-end gap-0.5">
        {item.myReview ? (
          // Already reviewed (one review per product, from any order)
          <>
            <span
              role="img"
              aria-label={`You rated it ${item.myReview.rating} out of 5`}
            >
              <Stars value={item.myReview.rating} />
            </span>
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-auto px-0 text-xs"
              aria-label={`Edit your review of ${item.name}`}
              onClick={onRate}
            >
              Edit review
            </Button>
          </>
        ) : delivered ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full text-xs"
            aria-label={`Rate ${item.name}`}
            onClick={onRate}
          >
            <IconStar
              data-icon="inline-start"
              className="size-3.5"
              aria-hidden="true"
            />
            Rate
          </Button>
        ) : cancelled ? null : (
          // Rating opens once the admin marks the order as done
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full text-xs"
              disabled
              aria-describedby={`rate-later-${item.productId}`}
            >
              <IconStar
                data-icon="inline-start"
                className="size-3.5"
                aria-hidden="true"
              />
              Rate
            </Button>
            <span
              id={`rate-later-${item.productId}`}
              className="text-[11px] text-muted-foreground"
            >
              Unavailable for now
            </span>
          </>
        )}
      </div>
    </li>
  );
}

// A custom cake: the customer's photo, made to order, so it isn't rated
function CustomCakeRow({ item }: { item: MyOrderItem }) {
  return (
    <li className="flex items-center gap-3 py-3">
      <div className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-muted">
        {item.image ? (
          <ProductImage
            src={item.image}
            alt=""
            sizes="48px"
            className="object-cover mix-blend-normal"
          />
        ) : (
          <IconCake
            className="absolute inset-0 m-auto size-6 text-muted-foreground"
            stroke={1.5}
          />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{item.name}</p>
        <p className="text-xs text-muted-foreground tabular-nums">
          Made to order · {peso.format(item.unitPrice * item.quantity)}
        </p>
      </div>
    </li>
  );
}
