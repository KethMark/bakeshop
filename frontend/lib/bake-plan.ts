import { useQuery } from "@tanstack/react-query";
import axios from "axios";

import { API_ORIGIN } from "@/lib/api-urls";

// GET /api/v1/admin/bake-plan. The numbers are worked out from past orders;
// Sugar writes the notes once a day.
export type BakePlanItem = {
  productId: number;
  name: string;
  stock: number;
  parStock: number;
  // Average sold on this weekday over up to the last 8 weeks
  expected: number;
  soldToday: number;
  // Units to bake now so stock covers what's still expected today
  bake: number;
  soldLastWeek: number;
  usualWeek: number;
};

export type BakePlanNotes = {
  summary: string;
  items: {
    productId: number;
    why: string;
    flag: "mayRunOut" | "slow" | null;
  }[];
  // A par level change Sugar suggests, if any
  tip: { productId: number; parStock: number; reason: string } | null;
};

export type BakePlan = {
  // "2026-12-12" and "Saturday", in Philippine time
  day: string;
  weekday: string;
  items: BakePlanItem[];
  // Null when there's nothing to plan or Sugar couldn't be reached
  notes: BakePlanNotes | null;
  writtenAt: string | null;
};

export const bakePlanQueryKey = ["admin", "bake-plan"] as const;

export function useBakePlan() {
  return useQuery({
    queryKey: bakePlanQueryKey,
    queryFn: async () => {
      const { data } = await axios.get<BakePlan>(
        `${API_ORIGIN}/api/v1/admin/bake-plan`,
        { withCredentials: true },
      );
      return data;
    },
  });
}
