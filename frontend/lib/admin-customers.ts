import { useQuery } from "@tanstack/react-query";
import axios from "axios";

import type { Customer, CustomerDetail } from "@/components/customers/schema";
import { API_ORIGIN } from "@/lib/api-urls";

const adminCustomersUrl = `${API_ORIGIN}/api/v1/admin/customers`;

// Prefix of every customers query, so one invalidation refreshes them all
export const adminCustomersQueryKey = ["admin", "customers"] as const;

// Newest first; admins aren't included
export function useAdminCustomers() {
  return useQuery({
    queryKey: adminCustomersQueryKey,
    queryFn: async () => {
      const { data } = await axios.get<Customer[]>(adminCustomersUrl, {
        withCredentials: true,
      });
      return data;
    },
  });
}

export function useAdminCustomer(id: string) {
  return useQuery({
    queryKey: [...adminCustomersQueryKey, id],
    queryFn: async () => {
      const { data } = await axios.get<CustomerDetail>(
        `${adminCustomersUrl}/${encodeURIComponent(id)}`,
        { withCredentials: true },
      );
      return data;
    },
    retry: false,
  });
}

const shortDate = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

export function formatDate(date: string | null) {
  return date ? shortDate.format(new Date(date)) : "—";
}