import { db } from "../prisma/db.js";
import { returnStock } from "./order.service.js";
import {
  canAdminMove,
  isFinal,
  ORDER_CANCELLED,
  type OrderStatus,
} from "./order-status.js";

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
      street: order.delivery?.street ?? null,
      barangay: order.delivery?.barangay ?? null,
      city: order.delivery?.city ?? null,
      // Empty for orders whose address had no map pin
      latitude: order.delivery?.latitude ?? null,
      longitude: order.delivery?.longitude ?? null,
      items,
      total: (subtotalCents + toCents(order.shippingFee)) / 100,
    };
  });
}

// Moves an order to a later step, or cancels it. Cancelling puts the items
// back in stock.
export async function updateOrderStatus(id: number, to: OrderStatus) {
  return db.transaction(async (tx) => {
    const order = await tx.orm.public.CustomerOrder.where({ id }).first();

    if (!order) throw new AdminOrderError(404, "Order not found.");

    const from = order.status;
    if (from === to) {
      throw new AdminOrderError(409, `This order is already ${to}.`);
    }
    if (isFinal(from)) {
      throw new AdminOrderError(
        409,
        `This order is ${from} and can't be changed anymore.`,
      );
    }
    if (!canAdminMove(from, to)) {
      throw new AdminOrderError(
        409,
        `Orders only move forward. This one is already ${from}.`,
      );
    }

    // Only if nobody changed it in the meantime, so two admins (or an admin
    // and a cancelling customer) can't both change it
    const updated = await tx.orm.public.CustomerOrder.where({
      id,
      status: from,
    }).update({ status: to });

    if (!updated) {
      throw new AdminOrderError(
        409,
        "This order was just changed by someone else. Refresh and try again.",
      );
    }

    if (to === ORDER_CANCELLED) await returnStock(tx, id);

    return { id: updated.id, orderId: updated.orderId, status: updated.status };
  });
}
