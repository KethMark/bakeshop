import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";

import {
  BOHOL_BOUNDS,
  DELIVERY_PROVINCE,
  distanceMeters,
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

// A position older than this means the phone lost signal: grey on maps,
// "last seen" for the customer and a red "Signal lost" for the shop
const STALE_AFTER_MS = 3 * 60_000;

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

// "40 m", "1.6 km"
export function formatDistance(meters: number) {
  return meters < 1000
    ? `${Math.round(meters)} m`
    : `${(meters / 1000).toFixed(1)} km`;
}

// One turn of a route: what to do, and where
export type RouteStep = {
  maneuver: {
    type: string;
    modifier?: string;
    instruction: string;
    location: [number, number];
  };
};

export type Route = {
  geometry: { type: "LineString"; coordinates: [number, number][] };
  // Meters and seconds, as Mapbox returns them
  distance: number;
  duration: number;
  // The turns, on routes from useRoute
  legs?: { steps: RouteStep[] }[];
};

const toPoint = ([longitude, latitude]: [number, number]) => ({
  latitude,
  longitude,
});

// Where the rider is on a route: the part already driven and the part ahead,
// how far they are from the line, the next two turns, and what's left
export function routeProgress(route: Route, at: MapPoint) {
  const line = route.geometry.coordinates;
  const nearestTo = (point: MapPoint) =>
    line.reduce(
      (best, coordinate, index) => {
        const meters = distanceMeters(point, toPoint(coordinate));
        return meters < best.meters ? { index, meters } : best;
      },
      { index: 0, meters: Infinity },
    );
  const here = nearestTo(at);
  // Meters from the start of the route to each point of the line
  const along = [0];
  for (let index = 1; index < line.length; index++) {
    along.push(
      along[index - 1] +
        distanceMeters(toPoint(line[index - 1]), toPoint(line[index])),
    );
  }
  const steps = (route.legs ?? []).flatMap(({ steps }) => steps);
  const stepsAt = steps.map(
    ({ maneuver }) => nearestTo(toPoint(maneuver.location)).index,
  );
  const nextIndex = stepsAt.findIndex((index) => index > here.index);
  const left = along[along.length - 1] - along[here.index];

  return {
    driven: line.slice(0, here.index + 1),
    ahead: line.slice(here.index),
    offRoute: here.meters,
    next: steps[nextIndex] ?? null,
    // Meters to the next turn
    nextIn:
      nextIndex === -1 ? left : along[stepsAt[nextIndex]] - along[here.index],
    then: nextIndex === -1 ? null : (steps[nextIndex + 1] ?? null),
    left,
    secondsLeft: route.distance ? (route.duration * left) / route.distance : 0,
  };
}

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
// delivery address, with its turns. Pass null to skip it.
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
            steps: true,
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

// Mapbox finds the best order for up to 12 points, the start included
export const MAX_TRIP_STOPS = 11;

// The best driving order through a trip's stops, from where the rider is
// (Mapbox Optimization API), with the whole route. Worked out again only when
// the stops change, so the order doesn't jump around while riding.
export function useTripRoute(
  start: MapPoint | null,
  stops: (MapPoint & { id: number })[],
) {
  return useQuery({
    queryKey: ["trip", ...stops.map(({ id }) => id)],
    queryFn: async () => {
      const points = [start!, ...stops]
        .map(({ latitude, longitude }) => `${longitude},${latitude}`)
        .join(";");
      const { data } = await axios.get<{
        trips: Route[];
        // In the order sent; waypoint_index is the place in the trip
        waypoints: { waypoint_index: number }[];
      }>(`https://api.mapbox.com/optimized-trips/v1/mapbox/driving/${points}`, {
        params: {
          source: "first",
          destination: "any",
          roundtrip: false,
          geometries: "geojson",
          overview: "full",
          access_token: MAPBOX_TOKEN,
        },
      });
      const trip = data.trips[0];
      if (!trip) return null;

      return {
        ...trip,
        // Stop ids in driving order
        order: stops
          .map(({ id }, index) => ({
            id,
            at: data.waypoints[index + 1]?.waypoint_index ?? 0,
          }))
          .toSorted((a, b) => a.at - b.at)
          .map(({ id }) => id),
      };
    },
    enabled: !!start && stops.length > 0 && stops.length <= MAX_TRIP_STOPS,
    staleTime: Infinity,
    placeholderData: (previous) => previous,
  });
}

// Opens Google Maps with driving directions to a pin
export function directionsUrl({ latitude, longitude }: MapPoint) {
  return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
}
