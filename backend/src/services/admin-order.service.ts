import { db } from "../prisma/db.js";

// "Done" means the order was delivered. It is final, and it lets the
// customer review the products in the order.
export const ORDER_IN_PROCESS = "In process";
export const ORDER_DONE = "Done";

export class AdminOrderError extends Error {
  readonly status: 404 | 409;

  constructor(status: 404 | 409, message: string) {
    super(message);
    this.status = status;
  }
}

function toCents(amount: unknown) {
  return Math.round(Number(amount) * 100);
}

// Newest first. The admin table filters, sorts, and pages in the browser.
export async function listOrders() {
  const orders = await db.orm.public.CustomerOrder.include(
    "customer",
    (customer) => customer.include("user"),
  )
    .include("delivery")
    .include("items", (items) => items.include("product"))
    .orderBy((order) => order.id.desc())
    .all();

  return orders.map((order) => {
    const items = order.items.map((item) => ({
      productId: item.productId,
      name: item.product.name,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
    }));

    // Totals are added in cents so they don't pick up rounding errors
    const subtotalCents = order.items.reduce(
      (sum, item) => sum + toCents(item.unitPrice) * item.quantity,
      0,
    );

    return {
      id: order.id,
      orderId: order.orderId,
      status: order.status,
      paymentMethod: order.paymentMethod,
      createdAt: order.createdAt,
      // A refined include is typed as nullable, though every order has a customer
      customerName: order.customer?.user.name ?? "Unknown customer",
      recipientName: order.delivery?.recipientName ?? null,
      city: order.delivery?.city ?? null,
      items,
      total: (subtotalCents + toCents(order.shippingFee)) / 100,
    };
  });
}

export async function markOrderDone(id: number) {
  // Only an order that is still in process can be marked as done, so two
  // admins clicking at once can't both "complete" it
  const updated = await db.orm.public.CustomerOrder.where({
    id,
    status: ORDER_IN_PROCESS,
  }).update({ status: ORDER_DONE });

  if (updated) return { id: updated.id, status: updated.status };

  const order = await db.orm.public.CustomerOrder.where({ id }).first();

  if (!order) throw new AdminOrderError(404, "Order not found.");
  throw new AdminOrderError(409, "This order is already marked as done.");
}