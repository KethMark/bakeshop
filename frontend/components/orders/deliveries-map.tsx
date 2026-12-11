"use client";

import { useEffect, useRef } from "react";
import type { MapRef } from "react-map-gl/mapbox";

import {
  boundsOf,
  DeliveryMap,
  MapPin,
  RiderPin,
  ShopPin,
} from "@/components/delivery-map/delivery-map";
import { SHOP_LOCATION } from "@/lib/delivery-locations";
import { isStale, savedPin, timeAgo, useNow } from "@/lib/delivery-map";
import { orderStatusInfo } from "@/lib/order-status";
import { cn } from "@/lib/utils";

import type { Order } from "./schema";

type DeliveriesMapProps = {
  orders: Order[];
  selectedId: number | null;
  onSelect: (id: number) => void;
};

// Every open order with a pin, numbered like the list beside it
export function DeliveriesMap({
  orders,
  selectedId,
  onSelect,
}: DeliveriesMapProps) {
  const mapRef = useRef<MapRef>(null);
  const pinned = orders.flatMap((order, index) => {
    const point = savedPin(order);
    return point ? [{ order, point, number: index + 1 }] : [];
  });
  // One dot per rider, wherever their phone last was
  const riders = new Map(
    orders.flatMap(({ rider }) =>
      rider?.location ? [[rider.id, { ...rider, location: rider.location }]] : [],
    ),
  );
  const now = useNow();
  const selected = pinned.find(({ order }) => order.id === selectedId)?.point;
  // Numbers, so a refresh of the orders doesn't fly the map again
  const latitude = selected?.latitude;
  const longitude = selected?.longitude;

  useEffect(() => {
    if (latitude === undefined || longitude === undefined) return;
    mapRef.current?.flyTo({ center: [longitude, latitude], zoom: 14 });
  }, [latitude, longitude]);

  return (
    <DeliveryMap
      ref={mapRef}
      initialViewState={{
        bounds: boundsOf([SHOP_LOCATION, ...pinned.map(({ point }) => point)]),
        fitBoundsOptions: { padding: 56, maxZoom: 14 },
      }}
    >
      <ShopPin />
      {pinned.map(({ order, point, number }) => (
        <MapPin
          key={order.id}
          point={point}
          label={`${number}. ${order.recipientName ?? order.customerName}, ${order.status}`}
          className={cn(
            "cursor-pointer",
            orderStatusInfo[order.status].pill,
            order.id === selectedId && "size-10 ring-2 ring-primary",
          )}
          onClick={() => onSelect(order.id)}
        >
          {number}
        </MapPin>
      ))}
      {[...riders.values()].map(({ id, name, location }) => {
        const firstName = name.split(" ")[0];
        const stale = isStale(location, now);

        return (
          <RiderPin
            key={id}
            point={location}
            label={`${name}, rider`}
            caption={
              stale
                ? `${firstName} · signal lost ${timeAgo(location.updatedAt, now)}`
                : firstName
            }
            stale={stale}
          />
        );
      })}
    </DeliveryMap>
  );
}
