import { or } from "@prisma/orm-postgres/orm-client";
import { db } from "../prisma/db.js";
import { isUnpaid, refundOrder, retryRefunds } from "./payment.service.js";
import { riderStatus } from "./rider-status.js";
import {
  orderTotalCents,
  returnStock,
  riderPosition,
  type Transaction,
} from "./order.service.js";
import {
  canAdminMove,
  isFinal,
  ORDER_BAKING,
  ORDER_CANCELLED,
  ORDER_DONE,
  ORDER_IN_PROCESS,
  ORDER_OUT_FOR_DELIVERY,
  type OrderStatus,
} from "./order-status.js";

// Done and cancelled orders older than this drop off the admin Orders page,
// so it doesn't load every order the shop has ever had
const RECENT_ORDER_DAYS = 90;

export class AdminOrderError extends Error {
  readonly status: 404 | 409;

  constructor(status: 404 | 409, message: string) {
    super(message);
    this.status = status;
  }
}

// Newest first: every order still open, and any placed in the last 90 days.
// The admin table filters, sorts, and pages in the browser. all includes
// older finished orders too, for Sugar's order search.
export async function listOrders({ all = false } = {}) {
  await retryRefunds();
  const since = all
    ? new Date(0)
    : new Date(Date.now() - RECENT_ORDER_DAYS * 24 * 60 * 60 * 1000);
  const orders = await db.orm.public.CustomerOrder.where((order) =>
    or(
      order.createdAt.gte(since),
      order.status.in([ORDER_IN_PROCESS, ORDER_BAKING, ORDER_OUT_FOR_DELIVERY]),
    ),
  )
    .include("customer", (customer) => customer.include("user"))
    .include("delivery", (delivery) =>
      delivery.include("rider", (rider) => rider.include("riderLocation")),
    )
    .include("items", (items) => items.include("product"))
    .orderBy((order) => order.id.desc())
    .all();

  // The shop only sees online orders once they're paid
  return orders.filter((order) => !isUnpaid(order)).map((order) => {
    const items = order.items.map((item) => ({
      productId: item.productId,
      name: item.product.name,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      message: item.message,
    }));

    return {
      id: order.id,
      orderId: order.orderId,
      status: order.status,
      paymentMethod: order.paymentMethod,
      refunded: !!order.refundedAt,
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
      rider: order.delivery?.rider
        ? {
            id: order.delivery.rider.id,
            name: order.delivery.rider.name,
            // Where they are, only while this order is on its way
            location:
              order.status === ORDER_OUT_FOR_DELIVERY
                ? riderPosition(order.delivery.rider.riderLocation)
                : null,
          }
        : null,
      items,
      total: orderTotalCents(order) / 100,
    };
  });
}

// Who marked an order delivered, and for riders where and when
export type DeliveredDetails = {
  deliveredById?: string | null;
  deliveredAt?: Date;
  deliveredLatitude?: number;
  deliveredLongitude?: number;
  deliveredDistance?: number;
};

// Moves an order to a later step, or cancels it. Cancelling puts the items
// back in stock and refunds an online payment. delivered is saved when it
// moves to Done.
export async function updateOrderStatus(
  id: number,
  to: OrderStatus,
  delivered: DeliveredDetails = {},
) {
  const updated = await db.transaction(async (tx) => {
    const order = await tx.orm.public.CustomerOrder.where({ id }).first();

    if (!order) throw new AdminOrderError(404, "Order not found.");

    if (isUnpaid(order)) {
      throw new AdminOrderError(409, `${order.orderId} hasn't been paid yet.`);
    }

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

    // When it left the shop and when it arrived. A cancelled order no longer
    // needs its rider.
    const delivery = tx.orm.public.OrderDelivery.where({ orderId: id });
    const { riderId } = (await delivery.first()) ?? {};
    if (to === ORDER_OUT_FOR_DELIVERY) {
      await delivery.update({ outForDeliveryAt: new Date() });
    }
    if (to === ORDER_DONE) {
      await delivery.update({ deliveredAt: new Date(), ...delivered });
    }
    if (to === ORDER_CANCELLED) await delivery.update({ riderId: null });
    if (riderId && isFinal(to)) await releaseRider(tx, riderId);

    return { id: updated.id, orderId: updated.orderId, status: updated.status };
  });

  if (to === ORDER_CANCELLED) await refundOrder(id);
  return updated;
}

// Whether the rider has an order out for delivery right now
export async function isDelivering(tx: Transaction, riderId: string) {
  const open = await tx.orm.public.OrderDelivery.where({ riderId })
    .where((delivery) => delivery.deliveredAt.isNull())
    .include("order")
    .all();

  return open.some(({ order }) => order?.status === ORDER_OUT_FOR_DELIVERY);
}

// Forgets a rider's position once they have nothing out for delivery, so
// nobody can see where they are after their last drop-off
export async function releaseRider(tx: Transaction, riderId: string) {
  if (await isDelivering(tx, riderId)) return;
  await tx.orm.public.RiderLocation.where({ riderId }).deleteAll();
}

// Picks who delivers one or more orders, or takes the rider off them
// (riderId null). Done and Cancelled orders keep the rider they had. All or
// nothing: one order that can't change stops the rest.
export async function assignRider(ids: number[], riderId: string | null) {
  return db.transaction(async (tx) => {
    const rider =
      riderId &&
      (await tx.orm.public.User.where({ id: riderId, role: "RIDER" })
        .include("riderProfile")
        .first());
    if (riderId && !rider) {
      throw new AdminOrderError(404, "That rider wasn't found.");
    }
    const status = rider && riderStatus(rider.riderProfile);
    if (rider && status !== "Verified") {
      throw new AdminOrderError(
        409,
        status === "License expired"
          ? `${rider.name}'s driver's license has expired. Update it on the Riders page first.`
          : `${rider.name} isn't verified yet. Finish their details on the Riders page first.`,
      );
    }

    const previousRiders = new Set<string>();
    for (const id of ids) {
      const order = await tx.orm.public.CustomerOrder.where({ id }).first();
      const delivery = tx.orm.public.OrderDelivery.where({ orderId: id });
      const current = await delivery.first();

      if (!order || !current) {
        throw new AdminOrderError(404, "Order not found.");
      }
      if (isUnpaid(order)) {
        throw new AdminOrderError(409, `${order.orderId} hasn't been paid yet.`);
      }
      if (isFinal(order.status)) {
        throw new AdminOrderError(
          409,
          `${order.orderId} is ${order.status}, so its rider can't change.`,
        );
      }

      await delivery.update({ riderId });
      if (current.riderId && current.riderId !== riderId) {
        previousRiders.add(current.riderId);
      }
    }

    // The old riders may have been on the way with these orders
    for (const previous of previousRiders) await releaseRider(tx, previous);

    return { ids, riderId, riderName: rider ? rider.name : null };
  });
}
