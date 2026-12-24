import { IconCircleCheck } from "@tabler/icons-react";

import { formatDistance } from "@/lib/delivery-map";
import { peso } from "@/lib/products";
import type { RiderDay } from "@/lib/rider";

// The shop's clock, so the times match the day picked
export const clockTime = new Intl.DateTimeFormat("en-PH", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Manila",
});

// Where it was marked delivered: "40 m from pin", or by the shop. null
// for orders delivered before this was kept.
export function dropOff({
  distance,
  markedByShop,
}: RiderDay["deliveries"][number]) {
  return markedByShop
    ? "Marked by shop"
    : distance === null
      ? null
      : `${formatDistance(distance)} from pin`;
}

// A delivered order, read-only: no buttons, so nothing can be tapped by
// mistake. Used on the rider's Done tab and, on phones, on View rider.
export function DeliveredCard({
  order,
}: {
  order: RiderDay["deliveries"][number];
}) {
  return (
    <li className="grid gap-2 rounded-xl border bg-muted/40 p-4 text-muted-foreground">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-foreground/80">
            {order.recipientName ?? "Customer"}
          </p>
          <p className="text-sm">
            {order.street}, {order.barangay}, {order.city}
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800 dark:bg-green-950 dark:text-green-300">
          <IconCircleCheck className="size-3.5" aria-hidden="true" />
          Delivered {clockTime.format(new Date(order.deliveredAt))}
        </span>
      </div>
      <p className="text-sm">
        {order.items
          .map(({ name, quantity }) => `${name} ×${quantity}`)
          .join(", ")}
      </p>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs">
        <p>
          {order.orderId}
          {order.outForDeliveryAt &&
            ` · Left the shop ${clockTime.format(new Date(order.outForDeliveryAt))}`}
          {order.minutes !== null && ` · ${order.minutes} min`}
          {dropOff(order) && ` · ${dropOff(order)}`}
        </p>
        <p className="text-sm font-semibold text-foreground/80 tabular-nums">
          {peso.format(order.total)}
          {order.paymentMethod !== "cod" && " · paid online"}
        </p>
      </div>
    </li>
  );
}
