// The steps of an order, in order. They match the OrderStatus enum in
// prisma/contract.prisma; keep frontend/lib/order-status.ts in sync too.
export const ORDER_IN_PROCESS = "In process";
export const ORDER_BAKING = "Baking";
export const ORDER_OUT_FOR_DELIVERY = "Out for delivery";
// "Done" means the order was delivered and paid (cash on delivery). It lets
// the customer review the products in the order.
export const ORDER_DONE = "Done";
export const ORDER_CANCELLED = "Cancelled";

export const ORDER_STATUSES = [
  ORDER_IN_PROCESS,
  ORDER_BAKING,
  ORDER_OUT_FOR_DELIVERY,
  ORDER_DONE,
  ORDER_CANCELLED,
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

// The steps an order moves forward through. Cancelled can come at any point
// before Done.
const ORDER_STEPS: readonly OrderStatus[] = [
  ORDER_IN_PROCESS,
  ORDER_BAKING,
  ORDER_OUT_FOR_DELIVERY,
  ORDER_DONE,
];

export function isFinal(status: OrderStatus) {
  return status === ORDER_DONE || status === ORDER_CANCELLED;
}

// Admins move an order forward (skipping steps is fine, for example straight
// to Done) or cancel it. A Done or Cancelled order can't change again.
export function canAdminMove(from: OrderStatus, to: OrderStatus) {
  if (isFinal(from)) return false;
  if (to === ORDER_CANCELLED) return true;
  return ORDER_STEPS.indexOf(to) > ORDER_STEPS.indexOf(from);
}

// Customers can cancel only until the bakers start on the order
export function canCustomerCancel(status: OrderStatus) {
  return status === ORDER_IN_PROCESS;
}
