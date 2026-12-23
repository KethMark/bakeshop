import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios, { isAxiosError } from "axios";

import { adminOrderErrorMessage } from "@/lib/admin-orders";
import { API_ORIGIN } from "@/lib/api-urls";
import type { MapPoint } from "@/lib/delivery-locations";
import type { OrderStatus } from "@/lib/order-status";
import { peso } from "@/lib/products";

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
  // What to collect, for cash on delivery
  total: number;
};

// "Collect ₱950.00", or that there's nothing to collect
export function collectText(order: Pick<RiderOrder, "paymentMethod" | "total">) {
  return order.paymentMethod === "cod"
    ? `Collect ${peso.format(order.total)}`
    : "Already paid";
}

// GET /api/v1/rider/orders: the orders, and how close (meters) the rider has
// to be to a pin to mark it delivered
export type RiderOrders = { dropOffRange: number; orders: RiderOrder[] };

export const riderOrdersQueryKey = ["rider", "orders"] as const;

// A rider's delivered orders on one day, from GET /api/v1/rider/orders/done
// (their own) and GET /api/v1/admin/riders/:id/deliveries
export type RiderDay = {
  date: string;
  delivered: number;
  items: number;
  // The cash on delivery orders: what the rider should hand over
  collected: number;
  // Shop to door; null when no order had a start time
  averageMinutes: number | null;
  deliveries: {
    id: number;
    orderId: string;
    paymentMethod: RiderOrder["paymentMethod"];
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
    // The address pin, and how far from it (meters) the rider marked it
    // delivered; distance is null when the shop marked it
    latitude: number | null;
    longitude: number | null;
    distance: number | null;
    markedByShop: boolean;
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
      const { data } = await axios.get<RiderOrders>(`${riderUrl}/orders`, {
        withCredentials: true,
      });
      return data;
    },
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
  });
}

// Starts a trip with one or more orders the rider has in hand
export function useStartTrip() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ids: number[]) => {
      await axios.post(
        `${riderUrl}/orders/start`,
        { ids },
        { withCredentials: true },
      );
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: riderOrdersQueryKey }),
  });
}

// A tap on "Mark as delivered": the order, where the phone was, how accurate
// that was in meters, and when
export type DeliveredTap = MapPoint & {
  id: number;
  accuracy: number;
  at: string;
};

// Taps made without signal wait in the phone's storage until they're sent
const QUEUE_KEY = "whiskly-rider-delivered";
const queueListeners = new Set<() => void>();

function subscribeQueue(listener: () => void) {
  queueListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    queueListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function postDelivered({ id, ...tap }: DeliveredTap) {
  return axios.post(`${riderUrl}/orders/${id}/delivered`, tap, {
    withCredentials: true,
  });
}

function writeQueue(taps: DeliveredTap[]) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(taps));
  queueListeners.forEach((listener) => listener());
}

// Marks orders delivered. Without signal the tap is kept on the phone and
// sent when the signal is back, every 15 seconds and when the phone goes
// online; the shop checks the drop-off range then. queued lists the taps
// still waiting, and rejected says why the shop refused a waiting one.
export function useMarkDelivered() {
  const queryClient = useQueryClient();
  const raw = useSyncExternalStore(
    subscribeQueue,
    () => localStorage.getItem(QUEUE_KEY) ?? "[]",
    () => "[]",
  );
  const queued = useMemo(() => JSON.parse(raw) as DeliveredTap[], [raw]);
  const [rejected, setRejected] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async (tap: DeliveredTap) => {
      try {
        await postDelivered(tap);
        return "sent" as const;
      } catch (error) {
        // No answer at all means no signal: keep the tap for later
        if (!isAxiosError(error) || error.response) throw error;
        writeQueue([...queued.filter(({ id }) => id !== tap.id), tap]);
        return "queued" as const;
      }
    },
    // Not waited for: without signal the refresh would hold up the tap
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: riderOrdersQueryKey });
    },
  });

  useEffect(() => {
    if (queued.length === 0) return;

    let sending = false;
    async function sendQueued() {
      if (sending) return;
      sending = true;
      for (const tap of queued) {
        try {
          await postDelivered(tap);
        } catch (error) {
          // Still no signal: try again later
          if (!isAxiosError(error) || !error.response) break;
          setRejected(
            adminOrderErrorMessage(
              error,
              "The shop couldn't mark an order delivered.",
            ),
          );
        }
        // Sent, or refused by the shop: either way it leaves the phone
        writeQueue(
          (
            JSON.parse(
              localStorage.getItem(QUEUE_KEY) ?? "[]",
            ) as DeliveredTap[]
          ).filter(({ id }) => id !== tap.id),
        );
      }
      sending = false;
      void queryClient.invalidateQueries({ queryKey: riderOrdersQueryKey });
    }

    const timer = setInterval(() => void sendQueued(), SHARE_EVERY_MS);
    window.addEventListener("online", sendQueued);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", sendQueued);
    };
  }, [queued, queryClient]);

  return { ...mutation, queued, rejected };
}

// While on, follows the phone's GPS and sends the position right away and
// then every 15 seconds, and keeps the screen awake so the phone doesn't stop
// sharing. Browsers only share while the page is open. position is the last
// one sent, which is what the shop and the customer see too; gps is the
// phone's latest fix, its accuracy in meters and heading in degrees (null
// while standing still). offline is true while sends get no answer; the
// latest position goes out once the signal is back.
export function useShareLocation(on: boolean) {
  const [position, setPosition] = useState<MapPoint | null>(null);
  const [gps, setGps] = useState<
    (MapPoint & { accuracy: number; heading: number | null }) | null
  >(null);
  const [sentAt, setSentAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);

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
        setOffline(false);
      } catch (sendError) {
        if (isAxiosError(sendError) && !sendError.response) {
          setOffline(true);
          return;
        }
        setError(
          adminOrderErrorMessage(sendError, "Could not send your location."),
        );
      }
    }

    const watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        latest = { latitude: coords.latitude, longitude: coords.longitude };
        setGps({
          ...latest,
          accuracy: coords.accuracy,
          // Phones report NaN while standing still
          heading: Number.isNaN(coords.heading) ? null : coords.heading,
        });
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
      // About every second, for the navigation view
      { enableHighAccuracy: true, maximumAge: 1_000 },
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

  return { position, gps, sentAt, error, offline };
}
