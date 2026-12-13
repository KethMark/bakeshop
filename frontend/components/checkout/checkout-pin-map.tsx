"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { GeolocateControl, type MapRef } from "react-map-gl/mapbox";
import { IconMapPinFilled } from "@tabler/icons-react";

import { DeliveryMap } from "@/components/delivery-map/delivery-map";
import { drawerToast } from "@/components/ui/toast";
import { isInBohol, type MapPoint } from "@/lib/delivery-locations";
import { cn } from "@/lib/utils";

type PinMapProps = {
  value: MapPoint | null;
  // The barangay the customer picked, to fly to before they place the pin
  barangayCenter: MapPoint | null;
  invalid: boolean;
  onChange: (value: MapPoint) => void;
};

// The pin stays in the middle and the customer moves the map under it,
// like the pin pickers on Grab and Shopee
export function PinMap({
  value,
  barangayCenter,
  invalid,
  onChange,
}: PinMapProps) {
  const mapRef = useRef<MapRef>(null);
  const start = value ?? barangayCenter;

  // Only before a pin is placed, so a saved pin isn't moved away
  const flyToBarangay = useEffectEvent((center: MapPoint) => {
    if (!value)
      mapRef.current?.flyTo({
        center: [center.longitude, center.latitude],
        zoom: 15,
      });
  });

  useEffect(() => {
    if (barangayCenter) flyToBarangay(barangayCenter);
  }, [barangayCenter]);

  return (
    <div
      className={cn(
        "relative h-56 overflow-hidden rounded-md border sm:h-64",
        invalid && "border-destructive",
      )}
    >
      <DeliveryMap
        ref={mapRef}
        {...(start && {
          initialViewState: {
            latitude: start.latitude,
            longitude: start.longitude,
            zoom: 15,
          },
        })}
        // Only moves the customer made: flying to the barangay isn't a pin
        onMoveEnd={(event) => {
          if (!event.originalEvent) return;
          const { lat, lng } = event.target.getCenter();
          onChange({ latitude: lat, longitude: lng });
        }}
      >
        <GeolocateControl
          showAccuracyCircle={false}
          showUserLocation={false}
          onGeolocate={({ coords }) => {
            const here = {
              latitude: coords.latitude,
              longitude: coords.longitude,
            };
            if (isInBohol(here)) {
              onChange(here);
            } else {
              drawerToast.add({
                title:
                  "You're outside Bohol. Move the map to your delivery address.",
                type: "warning",
              });
            }
          }}
          onError={() =>
            drawerToast.add({
              title:
                "Could not get your location. Move the map to your house instead.",
              type: "warning",
            })
          }
        />
      </DeliveryMap>

      <IconMapPinFilled
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute top-1/2 left-1/2 size-9 -translate-x-1/2 -translate-y-full text-primary drop-shadow-md",
          !value && "opacity-60",
        )}
      />
      <p className="pointer-events-none absolute bottom-8 left-1/2 -translate-x-1/2 rounded-full bg-foreground/85 px-3 py-1 text-xs whitespace-nowrap text-background">
        {value
          ? "Pinned. Move the map to adjust."
          : "Move the map to put the pin on your house"}
      </p>
    </div>
  );
}
