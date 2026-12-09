import { or } from "@prisma/orm-postgres/orm-client";

import { db } from "../prisma/db.js";
import {
  isDelivering,
  updateOrderStatus,
} from "./admin-order.service.js";
import { SHOP_TIME_ZONE } from "./admin-overview.service.js";
import {
  isFinal,
  ORDER_DONE,
  ORDER_OUT_FOR_DELIVERY,
} from "./order-status.js";
import { orderTotalCents, riderPosition } from "./order.service.js";

type MapPoint = { latitude: number; longitude: number };

export class RiderError extends Error {
  readonly status: 404 | 409;

  constructor(status: 404 | 409, message: string) {
    super(message);
    this.status = status;
  }
}

// The shop's calendar day of a moment, e.g. "2026-12-10"
function shopDay(date: Date) {
  return date.toLocaleDateString("en-CA", { timeZone: SHOP_TIME_ZONE });
}

// Every rider, by name, with what they are doing right now, for the admin
// Riders page
export async function listRiders() {
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const riders = await db.orm.public.User.where({ role: "RIDER" })
    .include("riderLocation")
    // Still open, or delivered recently enough to count for today
    .include("deliveries", (deliveries) =>
      deliveries
        .where((delivery) =>
          or(delivery.deliveredAt.isNull(), delivery.deliveredAt.gte(dayAgo)),
        )
        .include("order"),
    )
    .orderBy((user) => user.name.asc())
    .all();

  const today = shopDay(new Date());

  return riders.map((rider) => {
    const open = rider.deliveries.filter(
      ({ deliveredAt, order }) => !deliveredAt && order && !isFinal(order.status),
    );
    const onTheWay = open.filter(
      ({ order }) => order?.status === ORDER_OUT_FOR_DELIVERY,
    );

    return {
      id: rider.id,
      name: rider.name,
      email: rider.email,
      image: rider.image,
      assigned: open.length,
      // Cities of the orders they have out right now
      deliveringTo: [...new Set(onTheWay.map(({ city }) => city))],
      deliveredToday: rider.deliveries.filter(
        ({ deliveredAt }) => deliveredAt && shopDay(deliveredAt) === today,
      ).length,
      location: riderPosition(rider.riderLocation),
    };
  });
}

// Makes a signed-in account a rider. They have to sign in with Google once
// first, so the account exists.
export async function addRider(email: string) {
  const user = await db.orm.public.User.where({ email }).first();

  if (!user) {
    throw new RiderError(
      404,
      "No account uses that email yet. Ask them to sign in to the shop once with Google, then add them again.",
    );
  }
  if (user.role === "ADMIN") {
    throw new RiderError(409, "That account is an admin.");
  }
  if (user.role === "RIDER") {
    throw new RiderError(409, `${user.name} is already a rider.`);
  }

  await db.orm.public.User.where({ id: user.id }).update({ role: "RIDER" });
  return { id: user.id, name: user.name, email: user.email };
}

// Turns a rider back into a regular account. Orders they haven't delivered
// go back to "No rider yet".
export async function removeRider(userId: string) {
  return db.transaction(async (tx) => {
    const rider = tx.orm.public.User.where({ id: userId, role: "RIDER" });

    if (!(await rider.first())) throw new RiderError(404, "Rider not found.");
    if (await isDelivering(tx, userId)) {
      throw new RiderError(
        409,
        "This rider has an order out for delivery. Wait until it's delivered, or give it to another rider first.",
      );
    }

    await tx.orm.public.OrderDelivery.where({ riderId: userId })
      .where((delivery) => delivery.deliveredAt.isNull())
      .updateAll({ riderId: null });
    await tx.orm.public.RiderLocation.where({ riderId: userId }).deleteAll();
    await rider.update({ role: "USER" });
  });
}

// The rider's orders that aren't delivered yet, the ones on the way first
export async function listMyDeliveries(riderId: string) {
  const deliveries = await db.orm.public.OrderDelivery.where({ riderId })
    .where((delivery) => delivery.deliveredAt.isNull())
    .include("order", (order) =>
      order.include("items", (items) => items.include("product")),
    )
    .all();

  return deliveries
    .flatMap(({ order, ...delivery }) =>
      order && !isFinal(order.status)
        ? [
            {
              id: order.id,
              orderId: order.orderId,
              status: order.status,
              paymentMethod: order.paymentMethod,
              createdAt: order.createdAt,
              outForDeliveryAt: delivery.outForDeliveryAt,
              recipientName: delivery.recipientName,
              phone: delivery.phone,
              street: delivery.street,
              barangay: delivery.barangay,
              city: delivery.city,
              province: delivery.province,
              latitude: delivery.latitude,
              longitude: delivery.longitude,
              items: order.items.map((item) => ({
                productId: item.productId,
                name: item.product.name,
                quantity: item.quantity,
              })),
              // What to collect, since payment is cash on delivery
              total: orderTotalCents(order) / 100,
            },
          ]
        : [],
    )
    .toSorted(
      (a, b) =>
        Number(b.status === ORDER_OUT_FOR_DELIVERY) -
          Number(a.status === ORDER_OUT_FOR_DELIVERY) || a.id - b.id,
    );
}

// The rider starts a delivery or marks it delivered. Only their own orders,
// and only once it's on the way can it be marked delivered.
export async function updateDeliveryStatus(
  riderId: string,
  id: number,
  to: typeof ORDER_OUT_FOR_DELIVERY | typeof ORDER_DONE,
) {
  const delivery = await db.orm.public.OrderDelivery.where({
    orderId: id,
    riderId,
  })
    .include("order")
    .first();

  if (!delivery?.order) throw new RiderError(404, "Order not found.");
  if (to === ORDER_DONE && delivery.order.status !== ORDER_OUT_FOR_DELIVERY) {
    throw new RiderError(409, "Start the delivery first.");
  }

  return updateOrderStatus(id, to);
}

// Saves where the rider is. Only while they have an order on the way, so
// their position isn't kept when they aren't delivering.
export async function saveLocation(riderId: string, point: MapPoint) {
  return db.transaction(async (tx) => {
    if (!(await isDelivering(tx, riderId))) {
      throw new RiderError(409, "You have no order out for delivery.");
    }

    const location = { ...point, updatedAt: new Date() };
    await tx.orm.public.RiderLocation.upsert({
      create: { riderId, ...location },
      update: location,
      conflictOn: { riderId },
    });
  });
}
