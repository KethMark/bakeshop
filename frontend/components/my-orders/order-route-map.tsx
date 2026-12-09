"use client";

import { IconHome } from "@tabler/icons-react";

import {
  boundsOf,
  DeliveryMap,
  MapPin,
  RouteLine,
  ShopPin,
} from "@/components/delivery-map/delivery-map";
import { SHOP_LOCATION, type MapPoint } from "@/lib/delivery-locations";
import type { Route } from "@/lib/delivery-map";

type OrderRouteMapProps = {
  home: MapPoint;
  route: Route | null;
};

// The trip from the shop to the customer, both ends in view
export function OrderRouteMap({ home, route }: OrderRouteMapProps) {
  return (
    <DeliveryMap
      initialViewState={{
        bounds: boundsOf([SHOP_LOCATION, home]),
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
    </DeliveryMap>
  );
}
