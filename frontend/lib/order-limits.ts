import { isActive, isAwaitingPayment, type MyOrder } from "@/lib/my-orders";

// Keep in sync with backend/src/services/order.service.ts, which checks them.
export const MAX_COD_PIECES = 20;
export const MAX_UNPAID_ORDERS = 2;
export const MAX_ONLINE_PIECES = 50;

// Pieces in the customer's open cash on delivery orders. Custom cakes don't
// count: the shop agreed to each one.
export function openCodPieces(orders: MyOrder[]) {
  return orders
    .filter((order) => order.paymentMethod === "cod" && isActive(order))
    .flatMap((order) => order.items)
    .filter((item) => !item.customCake)
    .reduce((sum, item) => sum + item.quantity, 0);
}

export function unpaidOrders(orders: MyOrder[]) {
  return orders.filter(isAwaitingPayment).length;
}
