"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  IconAlertCircle,
  IconArrowLeft,
  IconCheck,
  IconChevronLeft,
  IconMap,
  IconMotorbike,
  IconNavigation,
  IconPhone,
} from "@tabler/icons-react";

import { EmptyBanner } from "@/components/bakeshop/empty-banner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { adminOrderErrorMessage } from "@/lib/admin-orders";
import { distanceMeters, SHOP_LOCATION } from "@/lib/delivery-locations";
import {
  directionsUrl,
  formatDistance,
  formatDuration,
  savedPin,
  SHOP_PHONE,
  timeAgo,
  useNow,
  useRoute,
  useTripRoute,
} from "@/lib/delivery-map";
import { peso } from "@/lib/products";
import {
  collectText,
  useMarkDelivered,
  useRiderOrders,
  useShareLocation,
  type RiderOrder,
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

// Turn-by-turn directions, loaded when the rider opens them
const RiderNavigation = dynamic(
  () =>
    import("./rider-navigation").then(({ RiderNavigation }) => RiderNavigation),
  { ssr: false },
);

// A GPS fix less accurate than this (meters) can't prove where the rider is
const MIN_ACCURACY = 100;

// The rider's trip: every order on the way, the stops in the best driving
// order, the next one on top with "Mark as delivered". Sharing the position
// can't be turned off while an order is on the way.
export function RiderTrip() {
  const { data, isPending, isLoadingError } = useRiderOrders();
  const delivered = useMarkDelivered();
  const [chosenId, setChosenId] = useState<number | null>(null);
  // The stop being confirmed, kept while the dialog closes even after the
  // trip moves on to the next stop
  const [confirming, setConfirming] = useState<RiderOrder | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [navigating, setNavigating] = useState(false);
  const now = useNow();

  const onTheWay =
    data?.orders.filter(({ status }) => status === "Out for delivery") ?? [];
  const sharing = useShareLocation(onTheWay.length > 0);
  const queuedIds = new Set(delivered.queued.map(({ id }) => id));
  // Taps waiting for signal are done as far as the rider is concerned
  const stops = onTheWay.filter(({ id }) => !queuedIds.has(id));
  const waiting = onTheWay.filter(({ id }) => queuedIds.has(id));

  const pinned = stops.flatMap((order) => {
    const pin = savedPin(order);
    return pin ? [{ ...pin, id: order.id }] : [];
  });
  const { data: trip = null } = useTripRoute(
    sharing.gps ?? SHOP_LOCATION,
    pinned,
  );
  // Driving order first; addresses without a pin go last
  const ordered = stops.toSorted(
    (a, b) => rank(trip?.order, a.id) - rank(trip?.order, b.id),
  );
  const current = ordered.find(({ id }) => id === chosenId) ?? ordered[0];
  const home = current ? savedPin(current) : null;
  const { data: leg = null } = useRoute(sharing.position, home);

  if (isPending) return <Skeleton className="m-4 h-96 rounded-xl" />;

  // Keeps trying on its own; a trip already on screen stays when it fails
  if (isLoadingError) {
    return (
      <div className="px-4 py-6 sm:px-6">
        <Alert variant="destructive">
          <IconAlertCircle aria-hidden="true" />
          <AlertTitle>Could not load your trip</AlertTitle>
          <AlertDescription>
            Check your signal and refresh the page to try again.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!current) {
    return (
      <div className="px-4 py-6 sm:px-6">
        <EmptyBanner
          icon={<IconMotorbike stroke={1.5} />}
          title={
            waiting.length > 0 ? "All stops are done" : "No orders on the way"
          }
          description={
            waiting.length > 0
              ? `${waiting.length} waiting for signal to reach the shop; keep this page open until they're sent.`
              : "Start a trip from My deliveries."
          }
          action={
            <Link
              href="/rider"
              className={buttonVariants({ variant: "outline" })}
            >
              <IconArrowLeft data-icon="inline-start" aria-hidden="true" />
              Back to my deliveries
            </Link>
          }
        />
      </div>
    );
  }

  const deliverTo = current.recipientName ?? "the customer";
  const fromPin = home && sharing.gps && distanceMeters(sharing.gps, home);
  const range = data?.dropOffRange ?? 0;
  // Why "Mark as delivered" can't be tapped yet; the shop checks it again
  const blocked = !home
    ? `This address has no map pin, so the shop has to confirm it. Call the shop${SHOP_PHONE ? ` at ${SHOP_PHONE}` : ""} once it's delivered.`
    : !sharing.gps
      ? "Finding where you are..."
      : sharing.gps.accuracy > MIN_ACCURACY
        ? `Waiting for a better GPS signal (±${formatDistance(sharing.gps.accuracy)}). Move to an open spot.`
        : fromPin !== null && fromPin > range
          ? `You're ${formatDistance(fromPin)} from the drop-off. Get within ${range} m.`
          : null;

  async function markDelivered(order: RiderOrder) {
    if (!sharing.gps) return;
    const { latitude, longitude, accuracy } = sharing.gps;
    try {
      const result = await delivered.mutateAsync({
        id: order.id,
        latitude,
        longitude,
        accuracy,
        at: new Date().toISOString(),
      });
      toast.add(
        result === "queued"
          ? {
              title:
                "Saved on your phone. It will be sent when you're back online.",
              type: "warning",
            }
          : {
              title: `Delivered to ${order.recipientName ?? "the customer"}.`,
              type: "success",
            },
      );
      setChosenId(null);
      setConfirmOpen(false);
    } catch (error) {
      toast.add({
        title: adminOrderErrorMessage(
          error,
          "Could not mark it delivered. Please try again.",
        ),
        type: "error",
      });
    }
  }

  function confirmDelivered() {
    setNavigating(false);
    setConfirming(current);
    setConfirmOpen(true);
  }

  const barangays = [...new Set(onTheWay.map(({ barangay }) => barangay))];
  const offline = sharing.offline || waiting.length > 0;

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
            Trip to {barangays.join(", ")}
          </h1>
          <p className="text-xs text-muted-foreground tabular-nums">
            Stop {ordered.indexOf(current) + 1} of {ordered.length}
            {trip && ` · ${formatDistance(trip.distance)} in all`}
          </p>
        </div>
      </div>

      <div className="flex-1 lg:grid lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="h-72 bg-muted sm:h-96 lg:h-auto lg:min-h-[34rem]">
          <OrderRouteMap
            homes={ordered.flatMap((order, index) => {
              const point = savedPin(order);
              return point
                ? [
                    {
                      point,
                      label: order.recipientName ?? "Customer",
                      number: index + 1,
                      active: order === current,
                    },
                  ]
                : [];
            })}
            route={trip}
            rider={
              sharing.position && {
                point: sharing.position,
                label: "You",
                stale: false,
              }
            }
          />
        </div>

        <div className="grid content-start gap-4 p-4 sm:p-6 lg:border-l">
          <div
            role="status"
            className={cn(
              "rounded-xl border p-3 text-sm",
              sharing.error
                ? "border-destructive/40 bg-destructive/5"
                : offline
                  ? "border-amber-300 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40"
                  : "border-green-200 bg-green-50 dark:border-green-900 dark:bg-green-950/40",
            )}
          >
            <p className="flex items-center gap-2 font-medium">
              <span
                aria-hidden="true"
                className={cn(
                  "size-2 rounded-full",
                  sharing.error
                    ? "bg-destructive"
                    : offline
                      ? "bg-amber-500"
                      : "bg-green-500",
                )}
              />
              {sharing.error
                ? "Your location isn't being shared"
                : offline
                  ? "No signal"
                  : "Sharing your location"}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {sharing.error ??
                (offline
                  ? "Keep riding. Your position and deliveries are kept on your phone and sent when the signal is back. Trying every 15 s."
                  : sharing.sentAt
                    ? `Sent ${timeAgo(new Date(sharing.sentAt).toISOString(), now)}. It stays on until every order is delivered; keep this page open.`
                    : "Finding where you are...")}
            </p>
          </div>

          {delivered.rejected && (
            <Alert variant="destructive">
              <IconAlertCircle aria-hidden="true" />
              <AlertDescription>{delivered.rejected}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-3 rounded-xl border p-4">
            <div>
              <div className="flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
                <span>Next stop</span>
                {leg && (
                  <span className="tabular-nums">
                    {formatDistance(leg.distance)} · about{" "}
                    {formatDuration(leg.duration)}
                  </span>
                )}
              </div>
              <p className="font-semibold">{deliverTo}</p>
              <p className="text-sm text-muted-foreground">
                {current.street}, {current.barangay}, {current.city}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {home && (
                <Button
                  className="col-span-2"
                  onClick={() => setNavigating(true)}
                >
                  <IconNavigation data-icon="inline-start" aria-hidden="true" />
                  Navigate
                </Button>
              )}
              <a
                href={`tel:${current.phone}`}
                className={buttonVariants({ variant: "outline" })}
              >
                <IconPhone data-icon="inline-start" aria-hidden="true" />
                Call
              </a>
              {home && (
                <a
                  href={directionsUrl(home)}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonVariants({ variant: "outline" })}
                >
                  <IconMap data-icon="inline-start" aria-hidden="true" />
                  Google Maps
                </a>
              )}
            </div>

            <div className="flex items-start justify-between gap-4 text-sm">
              <ul>
                {current.items.map(({ productId, name, quantity }) => (
                  <li key={productId}>
                    {name}{" "}
                    <span className="text-muted-foreground">×{quantity}</span>
                  </li>
                ))}
              </ul>
              <p className="shrink-0 font-semibold tabular-nums">
                {collectText(current)}
              </p>
            </div>
          </div>

          {(ordered.length > 1 || waiting.length > 0) && (
            <div className="grid gap-2">
              <h2 className="text-sm font-medium">Then</h2>
              <ul className="grid gap-2">
                {ordered.map(
                  (order, index) =>
                    order !== current && (
                      <StopRow
                        key={order.id}
                        order={order}
                        number={index + 1}
                        onSelect={() => setChosenId(order.id)}
                      />
                    ),
                )}
                {waiting.map((order) => (
                  <StopRow key={order.id} order={order} waiting />
                ))}
              </ul>
            </div>
          )}

          {/* Stays at the bottom of the screen on phones */}
          <div className="sticky bottom-0 -mx-4 grid gap-1.5 border-t bg-background p-4 sm:-mx-6 sm:px-6 lg:static lg:m-0 lg:border-0 lg:p-0">
            <Button
              size="lg"
              className="w-full"
              disabled={!!blocked || delivered.isPending}
              onClick={confirmDelivered}
            >
              <IconCheck data-icon="inline-start" aria-hidden="true" />
              Mark as delivered
            </Button>
            {blocked && (
              <p className="text-center text-xs text-muted-foreground">
                {blocked}
              </p>
            )}
          </div>
        </div>
      </div>

      {navigating && home && (
        // A new stop starts a new route
        <RiderNavigation
          key={current.id}
          order={current}
          gps={sharing.gps}
          offline={offline}
          canDeliver={!blocked && !delivered.isPending}
          onDeliver={confirmDelivered}
          onExit={() => setNavigating(false)}
        />
      )}

      <AlertDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!delivered.isPending) setConfirmOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delivered to {confirming?.recipientName ?? "the customer"}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Do this once they have the order
              {confirming?.paymentMethod === "cod" &&
                ` and you collected ${peso.format(confirming.total)}`}
              . You can&apos;t undo this.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={delivered.isPending}>
              Not yet
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={delivered.isPending || !confirming}
              onClick={() => confirming && markDelivered(confirming)}
            >
              Mark as delivered
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// Where an order sits in the driving order; ones Mapbox didn't place go last
function rank(order: number[] | undefined, id: number) {
  const at = order?.indexOf(id) ?? -1;
  return at === -1 ? Infinity : at;
}

// A later stop in the trip. Tapping it makes it the next stop, for when the
// rider wants another order than the one Mapbox suggests.
function StopRow({
  order,
  number,
  waiting,
  onSelect,
}: {
  order: RiderOrder;
  number?: number;
  waiting?: boolean;
  onSelect?: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        disabled={waiting}
        onClick={onSelect}
        className="flex w-full items-center gap-3 rounded-xl border p-3 text-left text-sm hover:bg-muted disabled:opacity-60 disabled:hover:bg-transparent"
      >
        <span
          aria-hidden="true"
          className="flex size-6 shrink-0 items-center justify-center rounded-full bg-amber-500 text-xs font-semibold text-white"
        >
          {waiting ? <IconCheck className="size-3.5" /> : number}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">
            {order.recipientName ?? "Customer"}
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {waiting
              ? "Delivered · waiting for signal"
              : `${order.street}, ${order.barangay}`}
          </span>
        </span>
        <span className="shrink-0 tabular-nums">{collectText(order)}</span>
      </button>
    </li>
  );
}
