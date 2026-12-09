import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios, { isAxiosError } from "axios";

import { API_ORIGIN } from "@/lib/api-urls";
import type { AddressFormValues } from "@/lib/checkout-schema";

// Keep in sync with MAX_ADDRESSES in backend/src/services/address.service.ts
export const MAX_ADDRESSES = 5;

export type SavedAddress = {
  id: number;
  // null for addresses saved before names were collected
  recipientName: string | null;
  label: string | null;
  street: string;
  barangay: string;
  city: string;
  province: string;
  phone: string;
  // null for addresses saved before pins were asked for
  latitude: number | null;
  longitude: number | null;
  isDefault: boolean;
  createdAt: string;
};

export type AddressInput = AddressFormValues & { isDefault: boolean };

const addressesUrl = `${API_ORIGIN}/api/v1/addresses`;

export const addressesQueryKey = ["addresses"] as const;

export function formatAddress(address: SavedAddress) {
  return `${address.street}, ${address.barangay}, ${address.city}, ${address.province}`;
}

// The address checkout should use: the one the customer picked if it still
// exists, otherwise their default (the API lists it first)
export function pickAddress(
  addresses: SavedAddress[] | undefined,
  chosenId: number | null,
) {
  return (
    addresses?.find((address) => address.id === chosenId) ??
    addresses?.[0] ??
    null
  );
}

export function addressErrorMessage(error: unknown, fallback: string) {
  return (
    (isAxiosError<{ message?: string }>(error) &&
      error.response?.data.message) ||
    fallback
  );
}

// Default first, then newest first
export function useAddresses() {
  return useQuery({
    queryKey: addressesQueryKey,
    queryFn: async () => {
      const { data } = await axios.get<SavedAddress[]>(addressesUrl, {
        withCredentials: true,
      });
      return data;
    },
    retry: false,
  });
}

export function useSaveAddress() {
  const queryClient = useQueryClient();

  return useMutation({
    // With an id it edits that address, without one it adds a new address
    mutationFn: async ({ id, ...address }: AddressInput & { id?: number }) => {
      const body = { ...address, label: address.label || null };
      const { data } = id
        ? await axios.put<SavedAddress>(`${addressesUrl}/${id}`, body, {
            withCredentials: true,
          })
        : await axios.post<SavedAddress>(addressesUrl, body, {
            withCredentials: true,
          });
      return data;
    },
    // Saving can move the default, so reload the whole list
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: addressesQueryKey }),
  });
}

export function useDeleteAddress() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) => {
      await axios.delete(`${addressesUrl}/${id}`, { withCredentials: true });
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: addressesQueryKey }),
  });
}
