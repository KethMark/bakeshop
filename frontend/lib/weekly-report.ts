import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

import { API_ORIGIN } from "@/lib/api-urls";

const weeklyReportUrl = `${API_ORIGIN}/api/v1/admin/weekly-report`;

// How the admin does a plan step: setParStock opens the par level box, the
// others open a page
export type PlanStepAction =
  | "setParStock"
  | "openRiders"
  | "openProducts"
  | "openInventory"
  | "openOrders"
  | "none";

export type PlanStep = {
  text: string;
  why: string;
  action: PlanStepAction;
  // Only for setParStock
  productId: number | null;
  parStock: number | null;
  done: boolean;
};

// GET /api/v1/admin/weekly-report. Weeks run Monday to Sunday in Philippine
// time and are named by their Monday. The numbers are worked out from orders
// and reviews; Sugar writes the report once the week is over.
export type WeeklyReport = {
  week: string;
  weekEnd: string;
  // True for the last full week, whose plan is for this week
  latest: boolean;
  // Weeks that have a report, newest first
  weeks: string[];
  // This week (current) and the week before (previous). Sales are delivered
  // orders; orders are placed orders that weren't cancelled.
  stats: {
    sales: { current: number; previous: number };
    orders: { current: number; previous: number };
    delivered: { current: number; previous: number };
    cancelled: { current: number; previous: number };
    busiestDay: { weekday: string; orders: number } | null;
  };
  // Units ordered this week and the week before, best sellers first
  products: {
    productId: number;
    name: string;
    stock: number;
    parStock: number;
    units: number;
    previousUnits: number;
  }[];
  reviews: { count: number; average: number | null };
  // Null when the week had no orders or Sugar couldn't be reached
  report: {
    summary: string;
    reviewThemes: { productId: number; name: string; text: string }[];
    plan: PlanStep[];
    // How the plan from the week before went
    lastWeek: { text: string; done: boolean; result: string | null }[];
  } | null;
  writtenAt: string | null;
};

export const weeklyReportQueryKey = ["admin", "weekly-report"] as const;

// week is a Monday like "2026-12-01"; left out, the last full week
export function useWeeklyReport(week?: string) {
  return useQuery({
    queryKey: [...weeklyReportQueryKey, week ?? "latest"],
    queryFn: async () => {
      const { data } = await axios.get<WeeklyReport>(weeklyReportUrl, {
        params: { week },
        withCredentials: true,
      });
      return data;
    },
  });
}

// Marks a step of a week's plan done, or not done again
export function usePlanStepDone(week: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ step, done }: { step: number; done: boolean }) =>
      axios.put(
        `${weeklyReportUrl}/${week}/steps/${step}`,
        { done },
        { withCredentials: true },
      ),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: weeklyReportQueryKey }),
  });
}
