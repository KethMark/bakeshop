import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

import { adminOrderErrorMessage } from "@/lib/admin-orders";
import { API_ORIGIN } from "@/lib/api-urls";
import type { MapPoint } from "@/lib/delivery-locations";
import type { OrderStatus } from "@/lib/order-status";

const riderUrl = `${API_ORIGIN}/api/v1/rider`;

// How often the rider's phone sends where it is
const SHARE_EVERY_MS = 15_000;

// One row of GET /api/v1/rider/orders
export type RiderOrder = {
  id: number;
  orderId: string;
  status: OrderStatus;
  paymentMethod: "gcash" | "cod" | "card";
  createdAt: string;
  outForDeliveryAt: string | null;
  recipientName: string | null;
  phone: string;
  street: string;
  barangay: string;
  city: string;
  province: string;
  // null when the address had no map pin
  latitude: number | null;
  longitude: number | null;
  items: { productId: number; name: string; quantity: number }[];
  // What to collect, since payment is cash on delivery
  total: number;
};

export const riderOrdersQueryKey = ["rider", "orders"] as const;

// A rider's delivered orders on one day, from GET /api/v1/rider/orders/done
// (their own) and GET /api/v1/admin/riders/:id/deliveries
export type RiderDay = {
  date: string;
  delivered: number;
  items: number;
  // Cash on delivery, so what the rider should hand over
  collected: number;
  // Shop to door; null when no order had a start time
  averageMinutes: number | null;
  deliveries: {
    id: number;
    orderId: string;
    recipientName: string | null;
    street: string;
    barangay: string;
    city: string;
    items: { productId: number; name: string; quantity: number }[];
    itemCount: number;
    outForDeliveryAt: string | null;
    deliveredAt: string;
    minutes: number | null;
    total: number;
  }[];
};

// Today in the shop's time zone, as the date inputs want it ("2026-12-11")
export function shopToday() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });
}

// The Done tab: what the signed-in rider delivered that day
export function useMyRiderDay(date: string) {
  return useQuery({
    queryKey: [...riderOrdersQueryKey, "done", date],
    queryFn: async () => {
      const { data } = await axios.get<RiderDay>(`${riderUrl}/orders/done`, {
        params: { date },
        withCredentials: true,
      });
      return data;
    },
  });
}

// Orders given to the signed-in rider that aren't delivered yet, the ones on
// the way first. Refreshes so new orders from the shop show up on their own.
export function useRiderOrders() {
  return useQuery({
    queryKey: riderOrdersQueryKey,
    queryFn: async () => {
      const { data } = await axios.get<RiderOrder[]>(`${riderUrl}/orders`, {
        withCredentials: true,
      });
      return data;
    },
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
  });
}

// Start delivery, or mark it delivered
export function useRiderStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: number;
      status: "Out for delivery" | "Done";
    }) => {
      await axios.patch(
        `${riderUrl}/orders/${id}/status`,
        { status },
        { withCredentials: true },
      );
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: riderOrdersQueryKey }),
  });
}

// While on, follows the phone's GPS and sends the position right away and
// then every 15 seconds, and keeps the screen awake so the phone doesn't stop
// sharing. Browsers only share while the page is open. position is the last
// one sent, which is what the shop and the customer see too.
export function useShareLocation(on: boolean) {
  const [position, setPosition] = useState<MapPoint | null>(null);
  const [sentAt, setSentAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!on) return;

    let latest: MapPoint | null = null;
    let sentOnce = false;
    let lock: WakeLockSentinel | null = null;
    let stopped = false;

    async function send() {
      const point = latest;
      if (!point) return;
      try {
        await axios.put(`${riderUrl}/location`, point, {
          withCredentials: true,
        });
        setPosition(point);
        setSentAt(Date.now());
        setError(null);
      } catch (sendError) {
        setError(
          adminOrderErrorMessage(sendError, "Could not send your location."),
        );
      }
    }

    const watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        latest = { latitude: coords.latitude, longitude: coords.longitude };
        if (!sentOnce) {
          sentOnce = true;
          void send();
        }
      },
      (gpsError) =>
        setError(
          gpsError.code === gpsError.PERMISSION_DENIED
            ? "Allow location for this site so the shop and the customer can follow the delivery."
            : "Can't find where you are. Check that location is on.",
        ),
      { enableHighAccuracy: true, maximumAge: 10_000 },
    );
    // Also while standing still, when the phone reports no new position
    const timer = setInterval(() => void send(), SHARE_EVERY_MS);

    // The screen lock is released when the page is hidden, so ask again
    async function keepAwake() {
      if (document.visibilityState !== "visible" || !navigator.wakeLock) return;
      const next = await navigator.wakeLock.request("screen").catch(() => null);
      if (stopped) void next?.release();
      else lock = next;
    }
    void keepAwake();
    document.addEventListener("visibilitychange", keepAwake);

    return () => {
      stopped = true;
      navigator.geolocation.clearWatch(watch);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", keepAwake);
      void lock?.release();
    };
  }, [on]);

  return { position, sentAt, error };
}
