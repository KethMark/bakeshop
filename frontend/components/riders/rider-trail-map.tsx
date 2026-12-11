"use client";

import {
  boundsOf,
  DeliveryMap,
  MapPin,
  RouteLine,
  ShopPin,
} from "@/components/delivery-map/delivery-map";
import { SHOP_LOCATION, type MapPoint } from "@/lib/delivery-locations";
import type { RiderDay } from "@/lib/rider";

// Where the rider's phone went during the day, in blue, and the addresses
// they delivered to, numbered in the order delivered
export function RiderTrailMap({
  trail,
  deliveries,
}: {
  trail: MapPoint[];
  deliveries: RiderDay["deliveries"];
}) {
  const homes = deliveries.flatMap(
    ({ id, latitude, longitude, recipientName }, index) =>
      latitude === null || longitude === null
        ? []
        : [
            {
              id,
              number: index + 1,
              label: recipientName ?? "Customer",
              point: { latitude, longitude },
            },
          ],
  );

  return (
    <DeliveryMap
      initialViewState={{
        bounds: boundsOf([
          SHOP_LOCATION,
          ...trail,
          ...homes.map(({ point }) => point),
        ]),
        fitBoundsOptions: { padding: 48, maxZoom: 15 },
      }}
    >
      {trail.length > 1 && (
        <RouteLine
          route={{
            geometry: {
              type: "LineString",
              coordinates: trail.map(({ longitude, latitude }) => [
                longitude,
                latitude,
              ]),
            },
          }}
          color="#2563eb"
        />
      )}
      <ShopPin />
      {homes.map(({ id, number, label, point }) => (
        <MapPin
          key={id}
          point={point}
          label={`${number}. ${label}`}
          className="bg-green-600 text-white"
        >
          {number}
        </MapPin>
      ))}
    </DeliveryMap>
  );
}
