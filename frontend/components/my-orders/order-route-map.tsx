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

type OrderRouteMapProps = {
  home: MapPoint;
  route: Route | null;
  // The rider on the way, if their phone has sent where they are
  rider: { point: MapPoint; label: string; stale: boolean } | null;
};

// The trip to the customer: the shop, the rider, and the address in view
export function OrderRouteMap({ home, route, rider }: OrderRouteMapProps) {
  return (
    <DeliveryMap
      initialViewState={{
        bounds: boundsOf(
          [SHOP_LOCATION, home, rider?.point].filter((point) => !!point),
        ),
        fitBoundsOptions: { padding: 56, maxZoom: 15 },
      }}
    >
      {route && <RouteLine route={route} />}
      <ShopPin />
      <MapPin
        point={home}
        label="Delivery address"
        className="bg-green-600 text-white"
      >
        <IconHome aria-hidden="true" />
      </MapPin>
      {rider && <RiderPin {...rider} />}
    </DeliveryMap>
  );
}
