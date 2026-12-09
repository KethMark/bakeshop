import type { RiderPosition } from "@/lib/delivery-map";

// One row of GET /api/v1/admin/riders
export type Rider = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  // Orders given to them that aren't delivered yet
  assigned: number;
  // Cities of the orders they have out for delivery right now
  deliveringTo: string[];
  deliveredToday: number;
  // Only while they have an order out for delivery
  location: RiderPosition | null;
};
