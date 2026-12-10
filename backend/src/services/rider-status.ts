import { SHOP_TIME_ZONE } from "./admin-overview.service.js";

// The shop's calendar day of a moment, e.g. "2026-12-10"
export function shopDay(date: Date) {
  return date.toLocaleDateString("en-CA", { timeZone: SHOP_TIME_ZONE });
}

// A date-only value (kept at midnight UTC) as "2031-03-14"
export function isoDay(date: Date) {
  return date.toISOString().slice(0, 10);
}

// Whether a rider can be given orders: details saved, verified by an admin,
// and a license that hasn't expired
export function riderStatus(
  profile: { verifiedAt: Date | null; licenseExpiresAt: Date; removedAt: Date | null } | null,
) {
  if (!profile || profile.removedAt) return "Needs details" as const;
  if (!profile.verifiedAt) return "Pending" as const;
  if (isoDay(profile.licenseExpiresAt) < shopDay(new Date())) {
    return "License expired" as const;
  }
  return "Verified" as const;
}
