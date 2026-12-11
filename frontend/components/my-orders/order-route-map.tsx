"use client";

import { IconHome } from "@tabler/icons-react";

import {
  boundsOf,
  DeliveryMap,
  MapPin,
  RiderPin,
  RouteLine,
  ShopPin,
} from "@/components/delivery-map/delivery-map";
import { SHOP_LOCATION, type MapPoint } from "@/lib/delivery-locations";
import type { Route } from "@/lib/delivery-map";
import { cn } from "@/lib/utils";

type OrderRouteMapProps = {
  // The delivery address, or a rider's trip stops numbered in driving order
  // (the current one active)
  homes: {
    point: MapPoint;
    label: string;
    number?: number;
    active?: boolean;
  }[];
  route: Pick<Route, "geometry"> | null;
  // The rider on the way, if their phone has sent where they are
  rider: { point: MapPoint; label: string; stale: boolean } | null;
};

// The trip to the customer: the shop, the rider, and the addresses in view
export function OrderRouteMap({ homes, route, rider }: OrderRouteMapProps) {
  return (
    <DeliveryMap
      initialViewState={{
        bounds: boundsOf(
          [
            SHOP_LOCATION,
            ...homes.map(({ point }) => point),
            rider?.point,
          ].filter((point) => !!point),
        ),
        fitBoundsOptions: { padding: 56, maxZoom: 15 },
      }}
    >
      {route && <RouteLine route={route} />}
      <ShopPin />
      {homes.map(({ point, label, number, active }) => (
        <MapPin
          key={`${point.latitude},${point.longitude},${number}`}
          point={point}
          label={label}
          className={cn(
            number === undefined || active
              ? "bg-green-600 text-white"
              : "bg-amber-500 text-white",
            active && "z-10 scale-110",
          )}
        >
          {number ?? <IconHome aria-hidden="true" />}
        </MapPin>
      ))}
      {rider && <RiderPin {...rider} />}
    </DeliveryMap>
  );
}
