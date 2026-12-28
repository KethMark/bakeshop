"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import {
  IconMapPinOff,
  IconMotorbike,
  IconNavigation,
} from "@tabler/icons-react";

import { EmptyBanner } from "@/components/bakeshop/empty-banner";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  directionsUrl,
  isStale,
  savedPin,
  timeAgo,
  useNow,
} from "@/lib/delivery-map";
import { isFinal, orderStatusInfo } from "@/lib/order-status";
import { cn } from "@/lib/utils";

import { OrderRiderCell } from "./order-rider-cell";
import { OrderStatusCell } from "./order-status-cell";
import type { Order } from "./schema";

// Mapbox only loads when the admin opens the Map tab
const DeliveriesMap = dynamic(
  () => import("./deliveries-map").then(({ DeliveriesMap }) => DeliveriesMap),
  {
    ssr: false,
    loading: () => <Skeleton className="size-full rounded-none" />,
  },
);

// Orders still to deliver: the list on one side, their pins on the other
export function OrdersMap({ orders }: { orders: Order[] }) {
  const open = orders.filter((order) => !isFinal(order.status));
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const now = useNow();

  if (open.length === 0) {
    return (
      <EmptyBanner
        icon={<IconMotorbike stroke={1.5} />}
        title="No orders to deliver right now"
        description="Open orders show up here with their pins."
      />
    );
  }

  return (
    <div className="grid overflow-hidden rounded-lg border lg:h-[36rem] lg:grid-cols-[22rem_minmax(0,1fr)]">
      <div className="h-[50dvh] min-h-72 bg-muted lg:order-last lg:h-full">
        <DeliveriesMap
          orders={open}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
      </div>

      <ol
        aria-label="Orders to deliver"
        className="divide-y overflow-y-auto border-t lg:border-t-0 lg:border-r"
      >
        {open.map((order, index) => {
          const pin = savedPin(order);
          const selected = order.id === selectedId;
          const { pill, icon: StatusIcon } = orderStatusInfo[order.status];

          return (
            <li key={order.id} className={cn(selected && "bg-muted/60")}>
              <button
                type="button"
                aria-pressed={selected}
                className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-muted/40"
                onClick={() => setSelectedId(order.id)}
              >
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                    pill,
                  )}
                >
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">
                      {order.recipientName ?? order.customerName}
                    </span>
                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
                        pill,
                      )}
                    >
                      <StatusIcon className="size-3" aria-hidden="true" />
                      {order.status}
                    </span>
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[order.street, order.barangay, order.city]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                  <RiderLine rider={order.rider} now={now} />
                  {!pin && (
                    <span className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                      <IconMapPinOff className="size-3.5" aria-hidden="true" />
                      No map pin on this address
                    </span>
                  )}
                </span>
              </button>

              {selected && (
                <div className="flex flex-wrap items-center gap-2 px-4 pb-3 pl-13">
                  <OrderStatusCell order={order} />
                  <OrderRiderCell orders={[order]} />
                  {pin && (
                    <a
                      href={directionsUrl(pin)}
                      target="_blank"
                      rel="noreferrer"
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                      )}
                    >
                      <IconNavigation
                        data-icon="inline-start"
                        aria-hidden="true"
                      />
                      Directions
                    </a>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// Who brings the order, and whether their phone is sending where they are
function RiderLine({ rider, now }: { rider: Order["rider"]; now: number }) {
  if (!rider) {
    return (
      <span className="mt-0.5 block text-xs text-destructive">
        No rider yet
      </span>
    );
  }

  const firstName = rider.name.split(" ")[0];
  const { location } = rider;
  const stale = !!location && isStale(location, now);

  return (
    <span
      className={cn(
        "mt-0.5 flex items-center gap-1 text-xs",
        !location
          ? "text-muted-foreground"
          : stale
            ? "font-medium text-destructive"
            : "text-blue-700 dark:text-blue-400",
      )}
    >
      <IconMotorbike className="size-3.5" aria-hidden="true" />
      {!location
        ? `${rider.name} will deliver`
        : stale
          ? `${firstName} · signal lost ${timeAgo(location.updatedAt, now)}`
          : `${firstName} · live`}
    </span>
  );
}
