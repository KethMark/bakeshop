"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { useMap } from "react-map-gl/mapbox";
import {
  IconArrowBackUp,
  IconArrowBearLeft,
  IconArrowBearRight,
  IconArrowSharpTurnLeft,
  IconArrowSharpTurnRight,
  IconArrowUp,
  IconCheck,
  IconCornerUpLeft,
  IconCornerUpRight,
  IconFlag,
  IconHome,
  IconVolume,
  IconVolumeOff,
  IconX,
} from "@tabler/icons-react";

import {
  DeliveryMap,
  MapPin,
  RiderPin,
  RouteLine,
} from "@/components/delivery-map/delivery-map";
import { Button } from "@/components/ui/button";
import type { MapPoint } from "@/lib/delivery-locations";
import {
  formatDistance,
  formatDuration,
  routeProgress,
  savedPin,
  useNow,
  useRoute,
  type RouteStep,
} from "@/lib/delivery-map";
import { collectText, type RiderOrder } from "@/lib/rider";
import { cn } from "@/lib/utils";

import { clockTime } from "./delivered-card";

// Farther than this from the route for 10 seconds gets a new route
const OFF_ROUTE_METERS = 50;
const OFF_ROUTE_MS = 10_000;

const turnIcons: Record<string, typeof IconArrowUp> = {
  uturn: IconArrowBackUp,
  "sharp left": IconArrowSharpTurnLeft,
  left: IconCornerUpLeft,
  "slight left": IconArrowBearLeft,
  "slight right": IconArrowBearRight,
  right: IconCornerUpRight,
  "sharp right": IconArrowSharpTurnRight,
};

type RiderNavigationProps = {
  order: RiderOrder;
  gps: (MapPoint & { heading: number | null }) | null;
  // Whether the shop got the last position, for the status pill
  offline: boolean;
  // Close enough to mark it delivered
  canDeliver: boolean;
  onDeliver: () => void;
  onExit: () => void;
};

// Turn-by-turn directions to the next stop, like a car's dashboard: a tilted
// map that follows the rider, the next turn on top, spoken turns, and a new
// route when the rider leaves this one
export function RiderNavigation({
  order,
  gps,
  offline,
  canDeliver,
  onDeliver,
  onExit,
}: RiderNavigationProps) {
  const home = savedPin(order);
  const now = useNow(1_000);
  const [muted, setMuted] = useState(false);
  // Where the route starts: where the rider was when it was asked for
  const [routeFrom, setRouteFrom] = useState(gps);
  const [offSince, setOffSince] = useState<number | null>(null);
  const { data: route = null } = useRoute(routeFrom, home);
  const progress = route && gps ? routeProgress(route, gps) : null;

  if (!routeFrom && gps) setRouteFrom(gps);
  const off = !!progress && progress.offRoute > OFF_ROUTE_METERS;
  if (off !== (offSince !== null)) setOffSince(off ? now : null);
  if (off && offSince !== null && now - offSince > OFF_ROUTE_MS) {
    setRouteFrom(gps);
    setOffSince(null);
  }

  const next = progress?.next ?? null;
  const close = !!progress && progress.nextIn < 100;
  // Says each turn when it comes up, and again just before it
  const speak = useEffectEvent(() => {
    if (muted || !next || !progress || !("speechSynthesis" in window)) return;
    const meters = progress.nextIn;
    const inWords =
      meters < 1000
        ? `${Math.round(meters / 50) * 50} meters`
        : `${(meters / 1000).toFixed(1)} kilometers`;
    speechSynthesis.cancel();
    speechSynthesis.speak(
      new SpeechSynthesisUtterance(
        close
          ? next.maneuver.instruction
          : `In ${inWords}, ${next.maneuver.instruction}`,
      ),
    );
  });
  useEffect(() => speak(), [next?.maneuver.instruction, close]);
  useEffect(
    () => () => {
      if ("speechSynthesis" in window) speechSynthesis.cancel();
    },
    [],
  );

  // Faces the way the rider rides; standing still, the way the route goes
  const ahead = progress?.ahead[Math.min(3, progress.ahead.length - 1)];
  const bearing =
    gps?.heading ??
    (gps && ahead
      ? bearingBetween(gps, { longitude: ahead[0], latitude: ahead[1] })
      : 0);

  return (
    <div className="fixed inset-0 z-50 bg-muted">
      {gps && home ? (
        <DeliveryMap
          initialViewState={{ ...gps, zoom: 17, pitch: 60, bearing }}
        >
          <FollowRider point={gps} bearing={bearing} />
          {progress && (
            <>
              <RouteLine
                route={{
                  geometry: {
                    type: "LineString",
                    coordinates: progress.driven,
                  },
                }}
                color="#9ca3af"
                width={9}
              />
              <RouteLine
                route={{
                  geometry: { type: "LineString", coordinates: progress.ahead },
                }}
                color="#2563eb"
                width={9}
              />
            </>
          )}
          <MapPin
            point={home}
            label={order.recipientName ?? "Customer"}
            className="bg-green-600 text-white"
          >
            <IconHome aria-hidden="true" />
          </MapPin>
          <RiderPin point={gps} label="You" stale={false} />
        </DeliveryMap>
      ) : (
        <p className="flex h-full items-center justify-center p-6 text-sm text-muted-foreground">
          Finding where you are...
        </p>
      )}

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 grid justify-items-start gap-2 p-3 sm:p-4">
        <div
          aria-live="polite"
          className="pointer-events-auto flex w-full items-center gap-4 rounded-2xl bg-green-900 p-4 text-white shadow-lg sm:max-w-lg"
        >
          {next ? (
            <>
              <TurnIcon step={next} className="size-10 shrink-0" />
              <div className="min-w-0">
                <p className="text-3xl font-semibold tabular-nums">
                  {formatDistance(progress?.nextIn ?? 0)}
                </p>
                <p className="truncate text-lg">{next.maneuver.instruction}</p>
              </div>
            </>
          ) : (
            <p className="text-lg">Finding the way...</p>
          )}
        </div>
        {progress?.then && (
          <p className="pointer-events-auto flex items-center gap-1.5 rounded-xl bg-green-800 px-3 py-1.5 text-sm text-white shadow">
            Then
            <TurnIcon step={progress.then} className="size-4" />
            {progress.then.maneuver.instruction}
          </p>
        )}
        <Button
          variant="outline"
          size="icon-lg"
          aria-label={muted ? "Turn voice on" : "Turn voice off"}
          aria-pressed={muted}
          onClick={() => setMuted(!muted)}
          className="pointer-events-auto justify-self-end rounded-full bg-background shadow-md"
        >
          {muted ? (
            <IconVolumeOff aria-hidden="true" />
          ) : (
            <IconVolume aria-hidden="true" />
          )}
        </Button>
      </div>

      <div className="absolute inset-x-0 bottom-0 z-10 grid gap-3">
        <p
          className={cn(
            "mx-3 flex w-fit items-center gap-2 rounded-full px-3 py-1 text-sm shadow-sm sm:mx-4",
            offline
              ? "bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
              : "bg-sky-50 text-sky-900 dark:bg-sky-950 dark:text-sky-200",
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "size-2 rounded-full",
              offline ? "bg-amber-500" : "bg-green-500",
            )}
          />
          {offline
            ? "No signal · sent when it's back"
            : "Sharing with the shop"}
        </p>

        <div className="grid gap-3 rounded-t-3xl border-t bg-background p-4 shadow-lg sm:mx-4 sm:mb-4 sm:max-w-lg sm:rounded-3xl sm:border">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-3xl font-semibold text-green-700 tabular-nums dark:text-green-400">
                {progress ? formatDuration(progress.secondsLeft) : "—"}
              </p>
              {progress && (
                <p className="text-sm text-muted-foreground tabular-nums">
                  {formatDistance(progress.left)} · arrive{" "}
                  {clockTime.format(now + progress.secondsLeft * 1000)}
                </p>
              )}
            </div>
            <Button variant="outline" size="lg" onClick={onExit}>
              <IconX data-icon="inline-start" aria-hidden="true" />
              Exit
            </Button>
          </div>
          <div className="flex items-baseline justify-between gap-3 border-t pt-3 text-sm">
            <p className="min-w-0 truncate">
              <span className="font-semibold">
                {order.recipientName ?? "Customer"}
              </span>{" "}
              · {order.street}, {order.barangay}
            </p>
            <p className="shrink-0 font-semibold tabular-nums">
              {collectText(order)}
            </p>
          </div>
          {canDeliver && (
            <Button size="lg" className="w-full" onClick={onDeliver}>
              <IconCheck data-icon="inline-start" aria-hidden="true" />
              Mark as delivered
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function TurnIcon({ step, className }: { step: RouteStep; className: string }) {
  const { type, modifier } = step.maneuver;
  const Icon =
    type === "arrive" ? IconFlag : (turnIcons[modifier ?? ""] ?? IconArrowUp);
  return <Icon className={className} aria-hidden="true" />;
}

// Keeps the rider in view as they move, low on the screen with the road
// ahead above them
function FollowRider({ point, bearing }: { point: MapPoint; bearing: number }) {
  const { current: map } = useMap();

  useEffect(() => {
    map?.easeTo({
      center: [point.longitude, point.latitude],
      bearing,
      pitch: 60,
      padding: { top: 240, bottom: 0, left: 0, right: 0 },
      duration: 900,
    });
  }, [map, point.longitude, point.latitude, bearing]);

  return null;
}

// Compass direction in degrees from one point to another
function bearingBetween(from: MapPoint, to: MapPoint) {
  const rad = Math.PI / 180;
  const y =
    Math.sin((to.longitude - from.longitude) * rad) *
    Math.cos(to.latitude * rad);
  const x =
    Math.cos(from.latitude * rad) * Math.sin(to.latitude * rad) -
    Math.sin(from.latitude * rad) *
      Math.cos(to.latitude * rad) *
      Math.cos((to.longitude - from.longitude) * rad);
  return (Math.atan2(y, x) / rad + 360) % 360;
}
