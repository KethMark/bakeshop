"use client";

import "mapbox-gl/dist/mapbox-gl.css";

import { useEffect, useState, type ReactNode, type Ref } from "react";
import Map, {
  Layer,
  Marker,
  NavigationControl,
  Source,
  type MapProps,
  type MapRef,
  type MarkerProps,
} from "react-map-gl/mapbox";
import { IconBuildingStore, IconMotorbike } from "@tabler/icons-react";

import {
  BOHOL_BOUNDS,
  SHOP_LOCATION,
  type MapPoint,
} from "@/lib/delivery-locations";
import { MAPBOX_TOKEN, type Route } from "@/lib/delivery-map";
import { cn } from "@/lib/utils";

type Bounds = [[number, number], [number, number]];

// Fits every point, so a map opens with the shop and the addresses in view
export function boundsOf(points: MapPoint[]): Bounds {
  const longitudes = points.map(({ longitude }) => longitude);
  const latitudes = points.map(({ latitude }) => latitude);

  return [
    [Math.min(...longitudes), Math.min(...latitudes)],
    [Math.max(...longitudes), Math.max(...latitudes)],
  ];
}

const bohol = boundsOf([
  { longitude: BOHOL_BOUNDS.west, latitude: BOHOL_BOUNDS.south },
  { longitude: BOHOL_BOUNDS.east, latitude: BOHOL_BOUNDS.north },
]);

// A little room around Bohol so pins near the coast aren't stuck at the edge
const panLimit: Bounds = [
  [bohol[0][0] - 0.3, bohol[0][1] - 0.3],
  [bohol[1][0] + 0.3, bohol[1][1] + 0.3],
];

// The shop's map: streets style, kept to Bohol, opens on the whole province
// unless initialViewState says otherwise
export function DeliveryMap({
  children,
  ...props
}: MapProps & { ref?: Ref<MapRef> }) {
  // Next keeps visited pages alive but hidden, and hiding a page destroys its
  // Mapbox map. A new key starts a fresh map when the page shows again.
  const [mapKey, setMapKey] = useState(0);
  useEffect(() => () => setMapKey((key) => key + 1), []);

  return (
    <Map
      key={mapKey}
      mapboxAccessToken={MAPBOX_TOKEN}
      mapStyle="mapbox://styles/mapbox/streets-v12"
      initialViewState={{ bounds: bohol, fitBoundsOptions: { padding: 16 } }}
      maxBounds={panLimit}
      style={{ width: "100%", height: "100%" }}
      {...props}
    >
      <NavigationControl showCompass={false} />
      {children}
    </Map>
  );
}

type MapPinProps = Omit<MarkerProps, "latitude" | "longitude"> & {
  point: MapPoint;
  label: string;
  className?: string;
  children: ReactNode;
};

// A round marker that sits on its spot, with an icon or number inside
export function MapPin({
  point,
  label,
  className,
  children,
  ...props
}: MapPinProps) {
  return (
    <Marker {...point} anchor="bottom" {...props}>
      <span
        role="img"
        aria-label={label}
        title={label}
        className={cn(
          "flex size-8 items-center justify-center rounded-full border-2 border-white text-xs font-semibold shadow-md [&_svg]:size-4",
          className,
        )}
      >
        {children}
      </span>
    </Marker>
  );
}

export function ShopPin() {
  return (
    <MapPin
      point={SHOP_LOCATION}
      label="Whiskly Bakeshop"
      className="bg-primary text-primary-foreground"
    >
      <IconBuildingStore aria-hidden="true" />
    </MapPin>
  );
}

// A driving route, or (in blue) the trail a rider's phone left
export function RouteLine({
  route,
  color = "#c2410c",
  width = 4,
}: {
  route: Pick<Route, "geometry">;
  color?: string;
  width?: number;
}) {
  return (
    <Source type="geojson" data={route.geometry}>
      <Layer
        type="line"
        layout={{ "line-cap": "round", "line-join": "round" }}
        paint={{
          "line-color": color,
          "line-width": width,
          "line-opacity": 0.85,
        }}
      />
    </Source>
  );
}

type RiderPinProps = {
  point: MapPoint;
  label: string;
  // A short name under the dot, on maps with more than one rider
  caption?: string;
  // Grey when the position is old
  stale: boolean;
};

// A rider's last known position: a blue dot with a glow while it's fresh
export function RiderPin({ point, label, caption, stale }: RiderPinProps) {
  return (
    <Marker
      latitude={point.latitude}
      longitude={point.longitude}
      anchor="center"
    >
      <span className="relative flex flex-col items-center">
        <span
          role="img"
          aria-label={label}
          title={label}
          className={cn(
            "flex size-8 items-center justify-center rounded-full border-2 border-white text-white shadow-md [&_svg]:size-4",
            stale
              ? "bg-muted-foreground"
              : "bg-blue-600 ring-6 ring-blue-600/20",
          )}
        >
          <IconMotorbike aria-hidden="true" />
        </span>
        {caption && (
          <span className="absolute top-full mt-1 rounded-full bg-background/90 px-1.5 text-[11px] font-medium whitespace-nowrap shadow-sm">
            {caption}
          </span>
        )}
      </span>
    </Marker>
  );
}
