import type { RiderPosition } from "@/lib/delivery-map";

// Only Verified riders can be given orders
export type RiderStatus =
  | "Needs details"
  | "Pending"
  | "Verified"
  | "License expired";

// One row of GET /api/v1/admin/riders
export type Rider = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  status: RiderStatus;
  licenseExpiresAt: string | null;
  // Orders given to them that aren't delivered yet
  assigned: number;
  // Cities of the orders they have out for delivery right now
  deliveringTo: string[];
  deliveredToday: number;
  // Only while they have an order out for delivery
  location: RiderPosition | null;
};

// GET /api/v1/admin/riders/:id. profile is null until an admin fills in the
// rider's details. Photo links work for 5 minutes.
export type RiderDetails = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  status: RiderStatus;
  profile: {
    fullName: string;
    birthday: string;
    mobile: string;
    street: string;
    barangay: string;
    city: string;
    province: string;
    plateNumber: string;
    licenseNumber: string;
    licenseExpiresAt: string;
    licenseExpiresSoon: boolean;
    secondIdType: "PhilSys" | "UMID" | "Passport" | null;
    secondIdNumber: string | null;
    emergencyName: string;
    emergencyRelationship: string;
    emergencyPhone: string;
    emergencyConfirmedAt: string | null;
    consentAt: string;
    verifiedAt: string | null;
    photos: {
      licenseFront: string | null;
      licenseBack: string | null;
      secondId: string | null;
    };
  } | null;
};
