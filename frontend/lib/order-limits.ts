import { isActive, isAwaitingPayment, type MyOrder } from "@/lib/my-orders";

// Keep in sync with backend/src/services/order.service.ts, which checks them.
export const MAX_OPEN_COD_ORDERS = 3;
export const MAX_COD_PIECES = 20;
export const MAX_UNPAID_ORDERS = 2;
export const MAX_ONLINE_PIECES = 50;

export type OpenCod = { orders: number; pieces: number };

// The customer's open cash on delivery orders. Custom cakes don't count: the
// shop agreed to each one.
export function openCod(orders: MyOrder[]): OpenCod {
  const open = orders.filter(
    (order) =>
      order.paymentMethod === "cod" &&
      isActive(order) &&
      !order.items.some((item) => item.customCake),
  );
  return {
    orders: open.length,
    pieces: open
      .flatMap((order) => order.items)
      .reduce((sum, item) => sum + item.quantity, 0),
  };
}

export function unpaidOrders(orders: MyOrder[]) {
  return orders.filter(isAwaitingPayment).length;
}
