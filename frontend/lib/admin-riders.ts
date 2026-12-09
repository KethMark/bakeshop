import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

import type { Rider } from "@/components/riders/schema";
import { adminOrdersQueryKey } from "@/lib/admin-orders";
import { API_ORIGIN } from "@/lib/api-urls";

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

// The account has to exist, so they sign in to the shop with Google once first
export function useAddRider() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (email: string) => {
      const { data } = await axios.post<{ name: string }>(
        adminRidersUrl,
        { email },
        { withCredentials: true },
      );
      return data;
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: adminRidersQueryKey }),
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
