"use client";

import { useState } from "react";
import Link from "next/link";
import {
  IconCircleCheck,
  IconLoader,
  IconMapPin,
  IconStar,
} from "@tabler/icons-react";

import { ProductImage } from "@/components/bakeshop/product-image";
import { Stars } from "@/components/bakeshop/star-rating";
import { Button } from "@/components/ui/button";
import {
  customerStatusLabel,
  isDelivered,
  paymentLabel,
  type MyOrder,
  type MyOrderItem,
} from "@/lib/my-orders";
import { peso } from "@/lib/products";
import { cn } from "@/lib/utils";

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
  const hidden = order.items.length - ITEMS_SHOWN;
  const items = expanded ? order.items : order.items.slice(0, ITEMS_SHOWN);
  const { delivery } = order;

  return (
    <article
      aria-labelledby={`order-${order.id}`}
      className="rounded-xl border bg-background p-4 sm:p-5"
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
            {placedAt.format(new Date(order.createdAt))} ·{" "}
            {paymentLabel[order.paymentMethod]}
          </p>
        </div>

        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
            delivered
              ? "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300"
              : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
          )}
        >
          {delivered ? (
            <IconCircleCheck className="size-3.5" aria-hidden="true" />
          ) : (
            <IconLoader className="size-3.5" aria-hidden="true" />
          )}
          {customerStatusLabel[order.status]}
        </span>
      </header>

      <ul className="mt-3 divide-y border-t">
        {items.map((item) => (
          <OrderItemRow
            key={item.productId}
            item={item}
            delivered={delivered}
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
        <p className="ml-auto font-semibold tabular-nums">
          Total {peso.format(order.total)}
        </p>
      </footer>
    </article>
  );
}

type OrderItemRowProps = {
  item: MyOrderItem;
  delivered: boolean;
  onRate: () => void;
};

function OrderItemRow({ item, delivered, onRate }: OrderItemRowProps) {
  const href = `/products/${item.productId}`;

  return (
    <li className="flex items-center gap-3 py-3">
      {/* Photo and name lead back to the product, to order it again */}
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden="true"
        className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-muted"
      >
        <ProductImage src={item.image} alt="" sizes="48px" className="p-1" />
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
            <IconStar className="size-3.5" aria-hidden="true" />
            Rate
          </Button>
        ) : (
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
              <IconStar className="size-3.5" aria-hidden="true" />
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
