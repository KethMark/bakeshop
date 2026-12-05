import type { Product } from "@/lib/products";

export type StockStatus = "Out of stock" | "Critical" | "Low stock" | "Good";

// A product is "selling fast" when this week's pace would sell out its
// current stock within this many days
const SELLING_FAST_DAYS = 3;

export type StockLevel = {
  status: StockStatus;
  // 0 to 100, for the progress bar (stock above par shows as full)
  percent: number;
  // Days until sold out at this week's pace; null with no orders this week
  daysLeft: number | null;
  sellingFast: boolean;
  // Low, Critical, Out of stock, or selling fast
  needsRestock: boolean;
  // Units needed to get back to par (0 when at or above it)
  toPar: number;
};

type StockFields = Pick<Product, "stock" | "parStock" | "soldThisWeek">;

export function stockLevel({
  stock,
  parStock,
  soldThisWeek,
}: StockFields): StockLevel {
  // Guards against a par of 0 from old data, so we never divide by 0
  const par = Math.max(parStock, 1);

  const status: StockStatus =
    stock <= 0
      ? "Out of stock"
      : stock <= par / 4
        ? "Critical"
        : stock <= par / 2
          ? "Low stock"
          : "Good";

  const daysLeft =
    stock > 0 && soldThisWeek > 0 ? stock / (soldThisWeek / 7) : null;

  const sellingFast = daysLeft !== null && daysLeft <= SELLING_FAST_DAYS;

  return {
    status,
    percent: Math.min((stock / par) * 100, 100),
    daysLeft,
    sellingFast,
    needsRestock: status !== "Good" || sellingFast,
    toPar: Math.max(par - stock, 0),
  };
}

// "Less than a day left", "About 12 days left", "Over a month left"
export function daysLeftLabel(daysLeft: number) {
  if (daysLeft < 1) return "Less than a day left";
  if (daysLeft > 30) return "Over a month left";
  const days = Math.round(daysLeft);
  return `About ${days} ${days === 1 ? "day" : "days"} left`;
}

const urgency: Record<StockStatus, number> = {
  "Out of stock": 0,
  Critical: 1,
  "Low stock": 2,
  Good: 3,
};

// Most urgent first: by status, then the fewest days left, then the
// emptiest bar
export function byUrgency(a: StockLevel, b: StockLevel) {
  return (
    urgency[a.status] - urgency[b.status] ||
    (a.daysLeft ?? Number.MAX_VALUE) - (b.daysLeft ?? Number.MAX_VALUE) ||
    a.percent - b.percent
  );
}