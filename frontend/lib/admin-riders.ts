import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

import type { Rider, RiderDetails } from "@/components/riders/schema";
import { adminOrdersQueryKey } from "@/lib/admin-orders";
import { API_ORIGIN } from "@/lib/api-urls";
import type { MapPoint } from "@/lib/delivery-locations";
import type { RiderDay } from "@/lib/rider";
import type { RiderFormValues } from "@/lib/rider-schema";

const adminRidersUrl = `${API_ORIGIN}/api/v1/admin/riders`;

export const adminRidersQueryKey = ["admin", "riders"] as const;

// By name. Refreshes every 15 seconds so "Live" and "Last seen" stay current.
export function useAdminRiders() {
  return useQuery({
    queryKey: adminRidersQueryKey,
    queryFn: async () => {
      const { data } = await axios.get<Rider[]>(adminRidersUrl, {
        withCredentials: true,
      });
      return data;
    },
    refetchInterval: 15_000,
  });
}

export function riderHref(id: string) {
  return `/admin/riders/${encodeURIComponent(id)}`;
}

// One rider's details and ID photos, for the View rider page
export function useAdminRider(id: string) {
  return useQuery({
    queryKey: [...adminRidersQueryKey, id],
    queryFn: async () => {
      const { data } = await axios.get<RiderDetails>(
        `${adminRidersUrl}/${encodeURIComponent(id)}`,
        { withCredentials: true },
      );
      return data;
    },
    // The photo links expire after 5 minutes
    staleTime: 4 * 60_000,
    refetchInterval: 4 * 60_000,
  });
}

// What the rider delivered on one day ("2026-12-11")
export function useAdminRiderDay(id: string, date: string) {
  return useQuery({
    queryKey: [...adminRidersQueryKey, id, "deliveries", date],
    queryFn: async () => {
      const { data } = await axios.get<RiderDay>(
        `${adminRidersUrl}/${encodeURIComponent(id)}/deliveries`,
        { params: { date }, withCredentials: true },
      );
      return data;
    },
  });
}

// Where the rider's phone was during one day ("2026-12-11"), oldest first.
// Kept for 30 days.
export function useAdminRiderTrail(id: string, date: string) {
  return useQuery({
    queryKey: [...adminRidersQueryKey, id, "trail", date],
    queryFn: async () => {
      const { data } = await axios.get<(MapPoint & { recordedAt: string })[]>(
        `${adminRidersUrl}/${encodeURIComponent(id)}/trail`,
        { params: { date }, withCredentials: true },
      );
      return data;
    },
  });
}

const deliverySettingsQueryKey = [...adminRidersQueryKey, "settings"];

// How close (meters) a rider has to be to the pin to mark an order delivered
export function useDropOffRange() {
  return useQuery({
    queryKey: deliverySettingsQueryKey,
    queryFn: async () => {
      const { data } = await axios.get<{ dropOffRange: number }>(
        `${adminRidersUrl}/settings`,
        { withCredentials: true },
      );
      return data.dropOffRange;
    },
  });
}

export function useSaveDropOffRange() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (dropOffRange: number) => {
      await axios.put(
        `${adminRidersUrl}/settings`,
        { dropOffRange },
        { withCredentials: true },
      );
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: deliverySettingsQueryKey }),
  });
}

// Adds a rider (id null) or saves their details. The account has to exist,
// so they sign in with Google once first. Photos left out keep the saved ones.
export function useSaveRider(id: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (values: RiderFormValues) => {
      // Only what the API takes: not the hasSaved... flags or empty photos
      const fields = Object.fromEntries(
        Object.entries(values).filter(
          ([name, value]) =>
            value !== undefined && !name.startsWith("hasSaved"),
        ),
      );
      const url = id
        ? `${adminRidersUrl}/${encodeURIComponent(id)}`
        : adminRidersUrl;
      const { data } = await axios<{ name: string }>({
        method: id ? "PUT" : "POST",
        url,
        data: fields,
        headers: { "Content-Type": "multipart/form-data" },
        withCredentials: true,
      });
      return data;
    },
    retry: false,
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: adminRidersQueryKey }),
        queryClient.invalidateQueries({ queryKey: adminOrdersQueryKey }),
      ]),
  });
}

// Reads a photo of an ID to fill the form. The photo isn't kept.
export function useReadRiderId() {
  return useMutation({
    mutationFn: async (image: File) => {
      const { data } = await axios.postForm<{
        fullName: string | null;
        birthday: string | null;
        idNumber: string | null;
        expiresAt: string | null;
        address: string | null;
      }>(`${adminRidersUrl}/read-id`, { image }, { withCredentials: true });
      return data;
    },
    retry: false,
  });
}

// Their orders that aren't delivered yet go back to "No rider yet"
export function useRemoveRider() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await axios.delete(`${adminRidersUrl}/${encodeURIComponent(id)}`, {
        withCredentials: true,
      });
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: adminRidersQueryKey }),
        queryClient.invalidateQueries({ queryKey: adminOrdersQueryKey }),
      ]),
  });
}
