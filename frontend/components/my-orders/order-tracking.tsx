"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { IconChevronRight, IconMapPin, IconPhone } from "@tabler/icons-react";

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
import {
  deliveryPreviewUrl,
  savedPin,
  SHOP_PHONE,
  useBarangayCenter,
  useRouteFromShop,
} from "@/lib/delivery-map";
import type { MyOrder } from "@/lib/my-orders";
import { orderStatusInfo, orderSteps } from "@/lib/order-status";
import { cn } from "@/lib/utils";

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
  const { data: route = null } = useRouteFromShop(open ? home : null);
  const currentStep = orderSteps.indexOf(order.status);

  const minutes = Math.round((route?.duration ?? 0) / 60);
  const driveTime =
    minutes >= 60
      ? `${Math.floor(minutes / 60)} h ${minutes % 60} min`
      : `${minutes} min`;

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
          <span className="flex items-center gap-1.5">
            <IconMapPin className="size-3.5" aria-hidden="true" />
            Track order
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
          <div className="h-64 bg-muted sm:h-72 lg:h-[30rem]">
            {home ? (
              <OrderRouteMap home={home} route={route} />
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
                  Drive from our shop in Guindulman
                </p>
                <p className="text-2xl font-semibold tabular-nums">
                  About {driveTime}
                </p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {(route.distance / 1000).toFixed(1)} km by road
                </p>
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
              <IconPhone aria-hidden="true" />
              Call the shop
            </a>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
