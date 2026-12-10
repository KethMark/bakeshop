"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  IconCheck,
  IconChevronLeft,
  IconMotorbike,
  IconNavigation,
  IconPhone,
} from "@tabler/icons-react";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { adminOrderErrorMessage } from "@/lib/admin-orders";
import { SHOP_LOCATION } from "@/lib/delivery-locations";
import {
  directionsUrl,
  formatDuration,
  savedPin,
  timeAgo,
  useNow,
  useRoute,
} from "@/lib/delivery-map";
import { peso } from "@/lib/products";
import {
  useRiderOrders,
  useRiderStatus,
  useShareLocation,
} from "@/lib/rider";
import { cn } from "@/lib/utils";

// The same map the customer sees, loaded only on this page
const OrderRouteMap = dynamic(
  () =>
    import("@/components/my-orders/order-route-map").then(
      ({ OrderRouteMap }) => OrderRouteMap,
    ),
  {
    ssr: false,
    loading: () => <Skeleton className="size-full rounded-none" />,
  },
);

// One delivery: the way there, sharing the rider's position while it's on
// the way, and "Mark as delivered"
export function RiderDelivering() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: orders, isPending } = useRiderOrders();
  const updateStatus = useRiderStatus();
  const [confirming, setConfirming] = useState(false);
  const order = orders?.find((o) => o.id === Number(id));
  const onTheWay = order?.status === "Out for delivery";
  const sharing = useShareLocation(onTheWay);
  const now = useNow();
  const home = order ? savedPin(order) : null;
  const { data: route = null } = useRoute(
    sharing.position ?? SHOP_LOCATION,
    home,
  );

  if (isPending) return <Skeleton className="m-4 h-96 rounded-xl" />;

  if (!order) {
    return (
      <div className="grid justify-items-start gap-3 px-4 py-6 sm:px-6">
        <p className="text-sm text-muted-foreground">
          This order isn&apos;t in your deliveries anymore. It may have been
          delivered, or given to another rider.
        </p>
        <Link href="/rider" className={buttonVariants({ variant: "outline" })}>
          Back to my deliveries
        </Link>
      </div>
    );
  }

  const deliverTo = order.recipientName ?? "the customer";
  const orderId = order.id;

  async function changeTo(status: "Out for delivery" | "Done") {
    try {
      await toast.promise(updateStatus.mutateAsync({ id: orderId, status }), {
        loading: {
          title:
            status === "Done" ? "Marking as delivered..." : "Starting...",
        },
        success: {
          title:
            status === "Done"
              ? `Delivered to ${deliverTo}.`
              : `On the way to ${deliverTo}.`,
        },
        error: (error: unknown) => ({
          title: adminOrderErrorMessage(
            error,
            "Could not update the order. Please try again.",
          ),
        }),
      });
      if (status === "Done") router.push("/rider");
    } catch {
      // The toast already shows what went wrong
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-center gap-2 border-b px-2 py-2 sm:px-4">
        <Link
          href="/rider"
          aria-label="Back to my deliveries"
          className={buttonVariants({ variant: "ghost", size: "icon" })}
        >
          <IconChevronLeft aria-hidden="true" />
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-semibold">
            Delivering to {deliverTo}
          </h1>
          <p className="text-xs text-muted-foreground">{order.orderId}</p>
        </div>
      </div>

      <div className="flex-1 lg:grid lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="h-72 bg-muted sm:h-96 lg:h-auto lg:min-h-[34rem]">
          {home ? (
            <OrderRouteMap
              home={home}
              route={route}
              rider={
                sharing.position && {
                  point: sharing.position,
                  label: "You",
                  stale: false,
                }
              }
            />
          ) : (
            <p className="flex h-full items-center justify-center p-6 text-center text-sm text-muted-foreground">
              This address has no map pin. Use the address below, or call{" "}
              {deliverTo}.
            </p>
          )}
        </div>

        <div className="grid content-start gap-4 p-4 sm:p-6 lg:border-l">
          {onTheWay && (
            <div
              role="status"
              className={cn(
                "rounded-xl border p-3 text-sm",
                sharing.error
                  ? "border-destructive/40 bg-destructive/5"
                  : "border-green-200 bg-green-50 dark:border-green-900 dark:bg-green-950/40",
              )}
            >
              <p className="flex items-center gap-2 font-medium">
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-2 rounded-full",
                    sharing.error ? "bg-destructive" : "bg-green-500",
                  )}
                />
                {sharing.error
                  ? "Your location isn't being shared"
                  : "Sharing your location"}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {sharing.error ??
                  (sharing.sentAt
                    ? `Sent ${timeAgo(new Date(sharing.sentAt).toISOString(), now)}. Keep this page open; the screen stays on while sharing.`
                    : "Finding where you are...")}
              </p>
            </div>
          )}

          <div>
            <div className="flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
              <span>Drop-off</span>
              {route && (
                <span className="tabular-nums">
                  {(route.distance / 1000).toFixed(1)} km · about{" "}
                  {formatDuration(route.duration)}
                </span>
              )}
            </div>
            <p className="font-semibold">{deliverTo}</p>
            <p className="text-sm text-muted-foreground">
              {order.street}, {order.barangay}, {order.city}, {order.province}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <a
              href={`tel:${order.phone}`}
              className={buttonVariants({ variant: "outline" })}
            >
              <IconPhone aria-hidden="true" />
              Call customer
            </a>
            {home && (
              <a
                href={directionsUrl(home)}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ variant: "outline" })}
              >
                <IconNavigation aria-hidden="true" />
                Directions
              </a>
            )}
          </div>

          <div className="flex items-start justify-between gap-4 rounded-xl border p-3 text-sm">
            <ul>
              {order.items.map(({ productId, name, quantity }) => (
                <li key={productId}>
                  {name} <span className="text-muted-foreground">×{quantity}</span>
                </li>
              ))}
            </ul>
            <p className="shrink-0 font-semibold tabular-nums">
              Collect {peso.format(order.total)}
            </p>
          </div>

          {/* Stays at the bottom of the screen on phones */}
          <div className="sticky bottom-0 -mx-4 border-t bg-background p-4 sm:-mx-6 sm:px-6 lg:static lg:m-0 lg:border-0 lg:p-0">
            {onTheWay ? (
              <Button
                size="lg"
                className="w-full"
                disabled={updateStatus.isPending}
                onClick={() => setConfirming(true)}
              >
                <IconCheck aria-hidden="true" />
                Mark as delivered
              </Button>
            ) : (
              <Button
                size="lg"
                className="w-full"
                disabled={updateStatus.isPending}
                onClick={() => changeTo("Out for delivery")}
              >
                <IconMotorbike aria-hidden="true" />
                Start delivery
              </Button>
            )}
          </div>
        </div>
      </div>

      <Dialog
        open={confirming}
        onOpenChange={(open) => {
          if (!updateStatus.isPending) setConfirming(open);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delivered to {deliverTo}?</DialogTitle>
            <DialogDescription>
              Do this once they have the order and you collected{" "}
              {peso.format(order.total)}. Sharing your location stops. You
              can&apos;t undo this.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose
              render={
                <Button variant="outline" disabled={updateStatus.isPending} />
              }
            >
              Not yet
            </DialogClose>
            <Button
              disabled={updateStatus.isPending}
              onClick={() => changeTo("Done")}
            >
              Mark as delivered
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
