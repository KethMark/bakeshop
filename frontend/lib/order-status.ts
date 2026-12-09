import {
  IconChefHat,
  IconCircleCheck,
  IconCircleX,
  IconLoader,
  IconTruckDelivery,
  type Icon,
} from "@tabler/icons-react";

// The steps of an order, in order. Keep in sync with
// backend/src/services/order-status.ts.
export const ORDER_STATUSES = [
  "In process",
  "Baking",
  "Out for delivery",
  "Done",
  "Cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

type StatusInfo = {
  icon: Icon;
  // Customers see "Delivered" where the admin sees "Done"
  customerLabel: string;
  // Colors for the customer's status pill
  pill: string;
  // Fill for the icon on the admin badges
  iconClass?: string;
};

export const orderStatusInfo: Record<OrderStatus, StatusInfo> = {
  "In process": {
    icon: IconLoader,
    customerLabel: "Order placed",
    pill: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  },
  Baking: {
    icon: IconChefHat,
    customerLabel: "Baking",
    pill: "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300",
  },
  "Out for delivery": {
    icon: IconTruckDelivery,
    customerLabel: "Out for delivery",
    pill: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  },
  Done: {
    icon: IconCircleCheck,
    customerLabel: "Delivered",
    pill: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300",
    iconClass: "fill-green-500 dark:fill-green-400",
  },
  Cancelled: {
    icon: IconCircleX,
    customerLabel: "Cancelled",
    pill: "bg-muted text-muted-foreground",
    iconClass: "text-destructive",
  },
};

// For the status filters in the admin tables
export const orderStatusOptions = ORDER_STATUSES.map((status) => ({
  label: status,
  value: status,
}));

// The path of an order that isn't cancelled, for the tracking steps too
export const orderSteps: readonly OrderStatus[] = [
  "In process",
  "Baking",
  "Out for delivery",
  "Done",
];

export function isFinal(status: OrderStatus) {
  return status === "Done" || status === "Cancelled";
}

// The statuses an admin can move an order to: any later step, or Cancelled
// before it's Done. The server checks this too.
export function nextStatuses(status: OrderStatus): OrderStatus[] {
  if (isFinal(status)) return [];
  return [...orderSteps.slice(orderSteps.indexOf(status) + 1), "Cancelled"];
}

// Customers can cancel only until the bakers start on the order
export function canCustomerCancel(status: OrderStatus) {
  return status === "In process";
}
