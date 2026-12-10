import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";

import {
  BOHOL_BOUNDS,
  DELIVERY_PROVINCE,
  isInBohol,
  SHOP_LOCATION,
  type DeliveryLocation,
  type MapPoint,
} from "@/lib/delivery-locations";

// A public (pk.) token, restricted to the shop's own URLs in the Mapbox account
export const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";

// Shown as "Call the shop" on the order tracking dialog when set
export const SHOP_PHONE = process.env.NEXT_PUBLIC_SHOP_PHONE;

// Where a rider was when their phone last sent its position
export type RiderPosition = MapPoint & { updatedAt: string };

// A position older than this is shown grey, as "last seen"
const STALE_AFTER_MS = 2 * 60_000;

export function isStale(position: RiderPosition, now: number) {
  return now - new Date(position.updatedAt).getTime() > STALE_AFTER_MS;
}

// "12 s ago", "3 min ago"
export function timeAgo(date: string, now: number) {
  const seconds = Math.max(0, Math.round((now - new Date(date).getTime()) / 1000));
  return seconds < 60 ? `${seconds} s ago` : `${Math.floor(seconds / 60)} min ago`;
}

// The time now, updated every few seconds, for "updated 12 s ago" labels
export function useNow(everyMs = 5_000) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(timer);
  }, [everyMs]);

  return now;
}

// "8 min", "1 h 5 min"
export function formatDuration(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  return minutes >= 60
    ? `${Math.floor(minutes / 60)} h ${minutes % 60} min`
    : `${minutes} min`;
}

export type Route = {
  geometry: { type: "LineString"; coordinates: [number, number][] };
  // Meters and seconds, as Mapbox returns them
  distance: number;
  duration: number;
};

// The pin saved with an address or order, if it has one
export function savedPin(place: {
  latitude: number | null;
  longitude: number | null;
}): MapPoint | null {
  return place.latitude === null || place.longitude === null
    ? null
    : { latitude: place.latitude, longitude: place.longitude };
}

// The middle of a Bohol barangay, from Mapbox. Centers the pin map on the
// barangay the customer picked, and stands in for the pin on addresses saved
// before pins were asked for. Pass null to skip the lookup.
export function useBarangayCenter(location: DeliveryLocation | null) {
  return useQuery({
    queryKey: ["barangay-center", location?.city, location?.barangay],
    queryFn: async () => {
      const { data } = await axios.get<{
        features: { geometry: { coordinates: [number, number] } }[];
      }>("https://api.mapbox.com/search/geocode/v6/forward", {
        params: {
          locality: location?.barangay,
          place: location?.city,
          region: DELIVERY_PROVINCE,
          country: "ph",
          bbox: [
            BOHOL_BOUNDS.west,
            BOHOL_BOUNDS.south,
            BOHOL_BOUNDS.east,
            BOHOL_BOUNDS.north,
          ].join(","),
          limit: 1,
          access_token: MAPBOX_TOKEN,
        },
      });
      const [longitude, latitude] =
        data.features[0]?.geometry.coordinates ?? [];
      if (longitude === undefined || latitude === undefined) return null;

      const center = { latitude, longitude };
      return isInBohol(center) ? center : null;
    },
    enabled: !!location?.barangay,
    // Barangays don't move
    staleTime: Infinity,
  });
}

// The driving route between two points, such as the shop or a rider and a
// delivery address. Pass null to skip it.
export function useRoute(from: MapPoint | null, to: MapPoint | null) {
  return useQuery({
    queryKey: [
      "route",
      from?.latitude,
      from?.longitude,
      to?.latitude,
      to?.longitude,
    ],
    queryFn: async () => {
      const points = [from!, to!]
        .map(({ latitude, longitude }) => `${longitude},${latitude}`)
        .join(";");
      const { data } = await axios.get<{ routes: Route[] }>(
        `https://api.mapbox.com/directions/v5/mapbox/driving/${points}`,
        {
          params: {
            geometries: "geojson",
            overview: "full",
            access_token: MAPBOX_TOKEN,
          },
        },
      );
      return data.routes[0] ?? null;
    },
    enabled: !!from && !!to,
    staleTime: Infinity,
    // Keeps the last line on the map while a rider's new route loads
    placeholderData: (previous) => previous,
  });
}

// A map picture of the shop and the delivery address, for the order card.
// A picture costs less than a live map and loads faster in a list.
export function deliveryPreviewUrl(home: MapPoint) {
  const pins = [
    `pin-s-bakery+9a3412(${SHOP_LOCATION.longitude},${SHOP_LOCATION.latitude})`,
    `pin-s-home+16a34a(${home.longitude},${home.latitude})`,
  ].join(",");

  return `https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/${pins}/auto/640x240@2x?padding=48&access_token=${MAPBOX_TOKEN}`;
}

// Opens Google Maps with driving directions to a pin
export function directionsUrl({ latitude, longitude }: MapPoint) {
  return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
}
