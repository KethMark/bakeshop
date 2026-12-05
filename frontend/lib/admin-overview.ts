import { useQuery } from "@tanstack/react-query";
import axios from "axios";

import { API_ORIGIN } from "@/lib/api-urls";

// GET /api/v1/admin/overview. Months and days follow Philippine time.
export type AdminOverview = {
  // This month so far vs last month up to the same point in time
  stats: {
    // Delivered orders only (cash on delivery), items plus delivery fee
    sales: { current: number; previous: number };
    orders: {
      current: number;
      previous: number;
      delivered: number;
      inProcess: number;
    };
    newCustomers: { current: number; previous: number };
    // Ordered this month and had ordered before
    returningCustomers: number;
    // Last day of last month's comparison, e.g. "2026-11-05"
    comparedTo: string;
  };
  // The last 90 days, oldest first. Sales are delivered orders; orders are
  // every placed order.
  daily: { date: string; sales: number; orders: number }[];
  // Best sellers from orders placed in the last 7 days
  topProducts: {
    productId: number;
    name: string;
    units: number;
    sales: number;
  }[];
};

export const adminOverviewQueryKey = ["admin", "overview"] as const;

export function useAdminOverview() {
  return useQuery({
    queryKey: adminOverviewQueryKey,
    queryFn: async () => {
      const { data } = await axios.get<AdminOverview>(
        `${API_ORIGIN}/api/v1/admin/overview`,
        { withCredentials: true },
      );
      return data;
    },
    // New orders show up without a page reload
    refetchInterval: 60_000,
  });
}

// "Nov 5" from "2026-11-05". Read as UTC so the day can't shift.
export function formatDay(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}