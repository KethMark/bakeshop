import boholLocations from "./bohol-locations.json";

// We only deliver within Bohol for now. Barangays per city or municipality
// come from the PSA's PSGC list (2025 Q2).
export const DELIVERY_PROVINCE = "Bohol";

export const deliveryLocations: Record<string, string[]> = boholLocations;

export type DeliveryLocation = {
  province: string;
  city: string;
  barangay: string;
};
