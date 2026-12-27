"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { IconChevronRight, IconMapPin, IconPhone } from "@tabler/icons-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { SHOP_LOCATION } from "@/lib/delivery-locations";
import {
  deliveryPreviewUrl,
  formatDuration,
  isStale,
  savedPin,
  SHOP_PHONE,
  timeAgo,
  useBarangayCenter,
  useNow,
  useRoute,
} from "@/lib/delivery-map";
import { useMyOrders, type MyOrder } from "@/lib/my-orders";
import { orderStatusInfo, orderSteps } from "@/lib/order-status";
import { cn, getInitials } from "@/lib/utils";

// Mapbox only loads when the customer opens the tracking dialog
const OrderRouteMap = dynamic(
  () => import("./order-route-map").then(({ OrderRouteMap }) => OrderRouteMap),
  {
    ssr: false,
    loading: () => <Skeleton className="size-full rounded-none" />,
  },
);

const placedAt = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const leftAt = new Intl.DateTimeFormat("en-PH", {
  hour: "numeric",
  minute: "2-digit",
});

type OrderTrackingProps = {
  order: MyOrder;
  delivery: NonNullable<MyOrder["delivery"]>;
};

// A map picture on the order card that opens the full tracking dialog
export function OrderTracking({ order, delivery }: OrderTrackingProps) {
  const [open, setOpen] = useState(false);
  const pin = savedPin(delivery);
  // Orders placed before pins were asked for use the barangay's middle
  const { data: barangayCenter = null } = useBarangayCenter(
    pin ? null : delivery,
  );
  const home = pin ?? barangayCenter;
  // Follows the rider every 15 seconds while the dialog is open
  useMyOrders(open, 15_000);
  const now = useNow();
  const { rider } = delivery;
  const riderAt = rider?.location ?? null;
  const stale = !!riderAt && isStale(riderAt, now);
  // From the rider once their phone sends where they are, else from the shop
  const { data: route = null } = useRoute(
    open ? (riderAt ?? SHOP_LOCATION) : null,
    home,
  );
  const currentStep = orderSteps.indexOf(order.status);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        className="group mt-3 block w-full overflow-hidden rounded-xl border text-left"
        aria-label={`Track ${order.orderId}`}
      >
        <span className="relative block h-28 bg-muted sm:h-36">
          {home && (
            <Image
              src={deliveryPreviewUrl(home)}
              alt=""
              fill
              unoptimized
              className="object-cover"
            />
          )}
        </span>
        <span className="flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium group-hover:bg-muted/50">
          <span className="flex min-w-0 items-center gap-1.5">
            <IconMapPin className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              Track order
              {rider && (
                <span className="font-normal text-muted-foreground">
                  {" "}
                  · {rider.firstName} is bringing it
                </span>
              )}
            </span>
          </span>
          <IconChevronRight
            className="size-4 text-muted-foreground"
            aria-hidden="true"
          />
        </span>
      </DialogTrigger>

      {/* Full screen on phones; map beside the details on laptops */}
      <DialogContent className="h-dvh max-h-dvh max-w-none grid-rows-[auto_minmax(0,1fr)_auto] gap-0 rounded-none p-0 sm:h-auto sm:max-h-[calc(100dvh-2rem)] sm:max-w-lg sm:rounded-[min(var(--radius-4xl),24px)] lg:max-w-4xl">
        <DialogHeader className="border-b px-4 py-3 pr-14 sm:px-6 sm:py-4">
          <DialogTitle>Track order</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {order.orderId}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 overflow-y-auto overscroll-contain lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:overflow-hidden">
          <div className="h-64 bg-muted sm:h-72 lg:h-auto lg:min-h-[30rem]">
            {home ? (
              <OrderRouteMap
                homes={[{ point: home, label: "Delivery address" }]}
                route={route}
                rider={
                  riderAt && {
                    point: riderAt,
                    label: `${rider?.firstName}, your rider`,
                    stale,
                  }
                }
              />
            ) : (
              <p className="flex h-full items-center justify-center p-6 text-center text-sm text-muted-foreground">
                We couldn&apos;t place this address on the map.
              </p>
            )}
          </div>

          <div className="grid content-start gap-5 px-4 py-4 sm:px-6 lg:overflow-y-auto">
            {route && (
              <div>
                <p className="text-xs text-muted-foreground">
                  {riderAt
                    ? "Arriving in about"
                    : "Drive from our shop in Guindulman"}
                </p>
                <p className="text-2xl font-semibold tabular-nums">
                  {riderAt ? "" : "About "}
                  {formatDuration(route.duration)}
                </p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {(route.distance / 1000).toFixed(1)} km{" "}
                  {riderAt ? "to go " : ""}by road
                </p>
              </div>
            )}

            {rider && (
              <div className="flex items-center gap-3 rounded-xl border p-3">
                <Avatar>
                  <AvatarFallback>{getInitials(rider.firstName)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="text-sm font-medium">
                    {rider.firstName} is{" "}
                    {delivery.riderNear ? "almost there" : "on the way"}
                  </p>
                  <p
                    className={cn(
                      "flex items-center gap-1.5 text-xs",
                      !riderAt
                        ? "text-muted-foreground"
                        : stale
                          ? "text-amber-700 dark:text-amber-400"
                          : "text-green-700 dark:text-green-400",
                    )}
                  >
                    {riderAt && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "size-2 rounded-full",
                          stale ? "bg-amber-500" : "bg-green-500",
                        )}
                      />
                    )}
                    {!riderAt
                      ? "Their location shows up once they start sharing it"
                      : stale
                        ? `Last seen ${timeAgo(riderAt.updatedAt, now)}`
                        : `Live · updated ${timeAgo(riderAt.updatedAt, now)}`}
                  </p>
                </div>
              </div>
            )}

            <ol aria-label="Order progress">
              {orderSteps.map((step, index) => {
                const { icon: StepIcon, customerLabel } = orderStatusInfo[step];
                const reached = index <= currentStep;

                return (
                  <li
                    key={step}
                    aria-current={index === currentStep ? "step" : undefined}
                    className="relative flex gap-3 pb-5 last:pb-0"
                  >
                    {/* Line down to the next step, filled once it's reached */}
                    {index < orderSteps.length - 1 && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute top-8 bottom-1 left-3.5 w-0.5 -translate-x-1/2 rounded-full",
                          index < currentStep ? "bg-primary" : "bg-border",
                        )}
                      />
                    )}
                    <span
                      className={cn(
                        "flex size-7 shrink-0 items-center justify-center rounded-full border",
                        index === currentStep
                          ? orderStatusInfo[step].pill
                          : reached
                            ? "border-primary bg-primary text-primary-foreground"
                            : "text-muted-foreground",
                      )}
                    >
                      <StepIcon className="size-4" aria-hidden="true" />
                    </span>
                    <div className="flex min-h-7 min-w-0 flex-col justify-center">
                      <p
                        className={cn(
                          "text-sm",
                          reached ? "font-medium" : "text-muted-foreground",
                        )}
                      >
                        {customerLabel}
                      </p>
                      {index === 0 && (
                        <p className="text-xs text-muted-foreground">
                          {placedAt.format(new Date(order.createdAt))}
                        </p>
                      )}
                      {step === "Out for delivery" &&
                        delivery.outForDeliveryAt && (
                          <p className="text-xs text-muted-foreground">
                            Left the shop at{" "}
                            {leftAt.format(new Date(delivery.outForDeliveryAt))}
                          </p>
                        )}
                    </div>
                  </li>
                );
              })}
            </ol>

            <div className="flex items-start gap-2 rounded-xl border p-3 text-sm">
              <IconMapPin
                className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <div className="min-w-0">
                {delivery.recipientName && (
                  <p className="font-medium">{delivery.recipientName}</p>
                )}
                <p className="text-muted-foreground wrap-anywhere">
                  {delivery.street}, {delivery.barangay}, {delivery.city},{" "}
                  {delivery.province}
                </p>
                {!pin && home && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    No pin on this address, so the map shows the middle of{" "}
                    {delivery.barangay}.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {SHOP_PHONE && (
          <DialogFooter className="border-t px-4 py-3 sm:px-6">
            <a
              href={`tel:${SHOP_PHONE}`}
              className={cn(
                buttonVariants({ variant: "outline" }),
                "w-full sm:w-auto",
              )}
            >
              <IconPhone data-icon="inline-start" aria-hidden="true" />
              Call the shop
            </a>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
