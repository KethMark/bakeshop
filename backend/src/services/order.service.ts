import { randomUUID } from "node:crypto";

import { db } from "../prisma/db.js";
import { findAddress, lockCustomer } from "./address.service.js";
import { isDeliveryLocation } from "./delivery-locations.js";
import { findCustomer, takeOutOfCart } from "./cart.service.js";
import {
  canCustomerCancel,
  ORDER_CANCELLED,
  ORDER_DONE,
  ORDER_IN_PROCESS,
  ORDER_OUT_FOR_DELIVERY,
} from "./order-status.js";
import {
  checkMyPayments,
  giveUpUnpaid,
  isUnpaid,
  onlinePaymentsOn,
  paymentDeadline,
  refundOrder,
  releaseUnpaidOrders,
  startPayment,
  type OnlinePaymentMethod,
} from "./payment.service.js";
import { takesMessage } from "./product-cache.service.js";
import { todaysPrices } from "./promo.service.js";
import { productImageUrl } from "./product-image.service.js";
import { toOwnReview } from "./review.service.js";

// message left out uses the one saved with the item in the cart
type OrderLine = {
  productId: number;
  quantity: number;
  message?: string | null | undefined;
};

export class OrderError extends Error {
  readonly status: 404 | 409 | 422;

  constructor(status: 404 | 409 | 422, message: string) {
    super(message);
    this.status = status;
  }
}

// Keep in sync with frontend/lib/shipping.ts, which shows the fee.
export function calculateShippingFee(subtotalCents: number) {
  if (subtotalCents >= 5000_00) return "150.00";
  if (subtotalCents >= 3000_00) return "100.00";
  return "50.00";
}

function createOrderId() {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
  return `ORD-${new Date().getFullYear()}-${suffix}`;
}

// The customer's address for a new order, with the same checks as checkout
export async function orderAddress(userId: string, addressId: number) {
  const customer = await findCustomer(userId);
  // Only the customer's own addresses can be used
  const address = customer && (await findAddress(customer.id, addressId));

  if (!address) {
    throw new OrderError(422, "Choose a delivery address.");
  }

  // Addresses saved before recipient names were collected
  if (!address.recipientName) {
    throw new OrderError(422, "Add the recipient's name to this address.");
  }

  // Addresses saved before delivery was limited to Bohol
  if (!isDeliveryLocation(address)) {
    throw new OrderError(
      422,
      "We only deliver within Bohol for now. Edit this address to choose a Bohol city and barangay.",
    );
  }

  return address;
}

// Cash on delivery takes the stock before anything is paid, so one account
// can only hold so much of it. Bigger orders are paid online or go through the
// contact form. Keep in sync with frontend/lib/order-limits.ts and
// components/checkout/checkout-limit.tsx, which show these before the order is
// placed.
export const MAX_OPEN_COD_ORDERS = 3;
export const MAX_COD_PIECES = 20;
// An online order holds its stock for 30 minutes before it's paid
export const MAX_UNPAID_ORDERS = 2;
export const MAX_ONLINE_PIECES = 50;

const BIGGER_ORDER = "For a bigger order, please contact us.";
const OR_PAY_ONLINE = "Or pay for this order by GCash or card.";
const TOO_MANY_ONLINE = `You can order up to ${MAX_ONLINE_PIECES} pieces online at a time. ${BIGGER_ORDER}`;

const countPieces = (lines: { quantity: number }[]) =>
  lines.reduce((sum, { quantity }) => sum + quantity, 0);

// Why the customer can't order these items with cash on delivery, or null if
// they can. Pieces are counted across all their open orders.
export async function codProblem(
  { orm }: Pick<Transaction, "orm">,
  customerId: number,
  lines: { quantity: number }[],
) {
  const open = (
    await orm.public.CustomerOrder.where({ customerId, paymentMethod: "cod" })
      .where((order) => order.status.neq(ORDER_DONE))
      .where((order) => order.status.neq(ORDER_CANCELLED))
      .include("items")
      .include("cakeRequest")
      .all()
  )
    // The shop agreed to each custom cake, and they take no stock
    .filter((order) => !order.cakeRequest);

  const pieces = countPieces(lines);
  const held = countPieces(open.flatMap((order) => order.items));
  const full = open.length >= MAX_OPEN_COD_ORDERS;
  if (!full && held + pieces <= MAX_COD_PIECES) return null;

  const online = onlinePaymentsOn();
  // Too big to pay online too
  if (online && pieces > MAX_ONLINE_PIECES) return TOO_MANY_ONLINE;

  // Before the pieces, or it would offer some to a customer who can't order any
  if (full) {
    return `You already have ${MAX_OPEN_COD_ORDERS} open cash on delivery orders. You can place another once one is delivered or cancelled.${online ? ` ${OR_PAY_ONLINE}` : ""}`;
  }
  if (held === 0) {
    return `Cash on delivery is for up to ${MAX_COD_PIECES} pieces in total. ${online ? "Please pay for this order by GCash or card." : BIGGER_ORDER}`;
  }
  const holding = `You have ${held} ${held === 1 ? "piece" : "pieces"} in open cash on delivery orders`;
  if (held >= MAX_COD_PIECES) {
    return `${holding}. You can order again once an order is delivered or cancelled.${online ? ` ${OR_PAY_ONLINE}` : ""}`;
  }
  return `${holding}, so you can order up to ${MAX_COD_PIECES - held} more. ${online ? OR_PAY_ONLINE : BIGGER_ORDER}`;
}

// Why the customer can't place another online order, or null if they can.
// Paid orders don't count.
async function unpaidProblem({ orm }: Transaction, customerId: number) {
  const waiting = await orm.public.CustomerOrder.where({
    customerId,
    status: ORDER_IN_PROCESS,
  })
    .where((order) => order.paymentMethod.neq("cod"))
    .where((order) => order.paidAt.isNull())
    .all();

  return waiting.length >= MAX_UNPAID_ORDERS
    ? `You have ${MAX_UNPAID_ORDERS} orders waiting for payment. Pay for one or cancel one on My orders first.`
    : null;
}

type PricedLine = {
  productId: number;
  quantity: number;
  unitPrice: string;
  message?: string | null;
};

// Saves an order "In process" with its items and a copy of the address, and
// works out the delivery fee from the items. Runs inside the caller's
// transaction, after the stock was taken.
export async function createOrder(
  tx: Transaction,
  address: Awaited<ReturnType<typeof orderAddress>>,
  paymentMethod: "cod" | OnlinePaymentMethod,
  lines: PricedLine[],
) {
  const {
    customerId,
    recipientName,
    street,
    barangay,
    city,
    province,
    phone,
    latitude,
    longitude,
  } = address;

  const subtotalCents = lines.reduce(
    (sum, { unitPrice, quantity }) =>
      sum + Math.round(Number(unitPrice) * 100) * quantity,
    0,
  );

  const order = await tx.orm.public.CustomerOrder.create({
    customerId,
    orderId: createOrderId(),
    status: ORDER_IN_PROCESS,
    paymentMethod,
    shippingFee: calculateShippingFee(subtotalCents),
    payBy: paymentMethod === "cod" ? null : paymentDeadline(),
  });

  await tx.orm.public.OrderDelivery.create({
    orderId: order.id,
    recipientName,
    street,
    barangay,
    city,
    province,
    phone,
    latitude,
    longitude,
  });

  for (const line of lines) {
    await tx.orm.public.OrderItem.create({ ...line, orderId: order.id });
  }

  return order;
}

export async function placeOrder(
  userId: string,
  items: OrderLine[],
  addressId: number,
  paymentMethod: "cod" | OnlinePaymentMethod,
  // What the customer saw at checkout, delivery included
  total?: number,
) {
  const [address, priceToday] = await Promise.all([
    orderAddress(userId, addressId),
    todaysPrices(),
  ]);
  const { customerId } = address;

  if (paymentMethod !== "cod" && countPieces(items) > MAX_ONLINE_PIECES) {
    throw new OrderError(409, TOO_MANY_ONLINE);
  }

  // The same lock order for everyone, so two orders can't block each other
  const lines = [...items].sort((a, b) => a.productId - b.productId);

  await Promise.all([
    // Stock held by orders nobody paid for is free again
    releaseUnpaidOrders(),
    // An order paid just now doesn't count as waiting for payment
    paymentMethod !== "cod" && checkMyPayments(customerId),
  ]);

  const placed = await db.transaction(async (tx) => {
    // Orders sent at the same time are checked one after the other
    await lockCustomer(tx, customerId);
    const problem =
      paymentMethod === "cod"
        ? await codProblem(tx, customerId, lines)
        : await unpaidProblem(tx, customerId);
    if (problem) throw new OrderError(409, problem);

    const priced: PricedLine[] = [];

    for (const { productId, quantity, message } of lines) {
      // Checks and takes the stock in one statement. The custom cake
      // product is only ordered through a custom cake request.
      const takeStock = tx.raw.sql`
        UPDATE "public"."Product"
        SET "stock" = "stock" - ${quantity}, "sold" = "sold" + ${quantity}
        WHERE "id" = ${productId} AND "stock" >= ${quantity}
          AND NOT "customCake"
        RETURNING "price", "category"::text AS "category", "takesMessage"
      `
        .returnsRow({
          price: { codecId: "pg/numeric@1", nullable: false },
          category: { codecId: "pg/text@1", nullable: false },
          takesMessage: { codecId: "pg/bool@1", nullable: true },
        })
        .build();

      const [product] = await tx.query(takeStock);

      if (!product) {
        const current = await tx.orm.public.Product.where({
          id: productId,
          customCake: false,
        }).first();
        throw new OrderError(
          409,
          current
            ? `Not enough stock for ${current.name}.`
            : "A product in your order is no longer available.",
        );
      }

      const inCart =
        message === undefined
          ? await tx.orm.public.CartItem.where({ customerId, productId }).first()
          : null;

      priced.push({
        productId,
        quantity,
        unitPrice: String(priceToday({ ...product, id: productId }).price),
        message: takesMessage(product)
          ? message === undefined
            ? (inCart?.message ?? null)
            : message
          : null,
      });
    }

    const order = await createOrder(tx, address, paymentMethod, priced);

    // A promo may have ended while the checkout page was open
    if (
      total !== undefined &&
      toCents(total) !== orderTotalCents({ ...order, items: priced })
    ) {
      throw new OrderError(
        409,
        "A price just changed. Check the new total, then place your order again.",
      );
    }

    // Items paid online stay in the cart until the payment comes in
    if (paymentMethod === "cod") await takeOutOfCart(tx, customerId, priced);

    return { ...order, items: priced };
  });

  if (paymentMethod === "cod") return { orderId: placed.orderId };

  try {
    return {
      orderId: placed.orderId,
      checkoutUrl: await startPayment(placed, paymentMethod),
    };
  } catch (error) {
    console.error(`Could not start the payment of ${placed.orderId}:`, error);
    await giveUpUnpaid(placed);
    throw new OrderError(
      409,
      "Online payment isn't working right now. Please try again, or choose cash on delivery.",
    );
  }
}

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Puts a cancelled order's items back on the shelf: the stock goes back up
// and they no longer count as sold. Call it in the same transaction that
// cancels the order.
export async function returnStock(tx: Transaction, orderId: number) {
  const items = await tx.orm.public.OrderItem.where({ orderId }).all();

  // Same lock order as placeOrder, so the two can't block each other
  for (const { productId, quantity } of items.toSorted(
    (a, b) => a.productId - b.productId,
  )) {
    const putBack = tx.raw.sql`
      UPDATE "public"."Product"
      SET "stock" = "stock" + ${quantity},
          "sold" = greatest("sold" - ${quantity}, 0)
      WHERE "id" = ${productId} AND NOT "customCake"
      RETURNING "id"
    `
      .returnsRow({ id: { codecId: "pg/int4@1", nullable: false } })
      .build();

    await tx.query(putBack);
  }
}

// A customer cancels their own order. Only possible while it is still
// "In process": once baking starts, the shop has to handle it.
export async function cancelMyOrder(userId: string, id: number) {
  const customer = await findCustomer(userId);
  if (!customer) throw new OrderError(404, "Order not found.");

  const unpaid = await db.orm.public.CustomerOrder.where({
    id,
    customerId: customer.id,
    status: ORDER_IN_PROCESS,
  }).first();

  // The payment page has to close first, so nobody pays for a cancelled order
  if (unpaid && isUnpaid(unpaid)) {
    const result = await giveUpUnpaid(unpaid).catch(() => "busy" as const);
    if (result === "busy") {
      throw new OrderError(
        409,
        "Your payment may still be going through. Try again in a minute.",
      );
    }
    if (result === "cancelled") {
      return { id, orderId: unpaid.orderId, status: ORDER_CANCELLED };
    }
    // Paid just now: cancelled below like any paid order
  }

  const cancelled = await db.transaction(async (tx) => {
    const order = await tx.orm.public.CustomerOrder.where({
      id,
      customerId: customer.id,
    }).first();

    if (!order) throw new OrderError(404, "Order not found.");
    if (order.status === ORDER_CANCELLED) {
      throw new OrderError(409, "This order is already cancelled.");
    }
    if (!canCustomerCancel(order.status)) {
      throw new OrderError(
        409,
        "We've already started on this order, so it can't be cancelled anymore.",
      );
    }

    // Only while it is still in process, in case the shop moved it just now
    const cancelled = await tx.orm.public.CustomerOrder.where({
      id,
      status: order.status,
    }).update({ status: ORDER_CANCELLED });

    if (!cancelled) {
      throw new OrderError(
        409,
        "This order was just updated by the shop. Refresh to see where it is.",
      );
    }

    await returnStock(tx, order.id);
    return { id: cancelled.id, orderId: cancelled.orderId, status: cancelled.status };
  });

  await refundOrder(id);
  return cancelled;
}

function toCents(amount: unknown) {
  return Math.round(Number(amount) * 100);
}

// A rider's saved position as the apps read it
export function riderPosition(
  location: { latitude: number; longitude: number; updatedAt: Date } | null,
) {
  return (
    location && {
      latitude: location.latitude,
      longitude: location.longitude,
      updatedAt: location.updatedAt,
    }
  );
}

export type PricedOrder = {
  shippingFee: unknown;
  items: { quantity: number; unitPrice: unknown }[];
};

// Items plus shipping, in cents so sums don't pick up rounding errors
export function orderTotalCents(order: PricedOrder) {
  return order.items.reduce(
    (sum, item) => sum + toCents(item.unitPrice) * item.quantity,
    toCents(order.shippingFee),
  );
}

// The signed-in customer's orders, newest first, for the "My Orders" page.
// Each item carries the customer's review of that product, if any, so the
// page knows whether to show "Rate" or "Edit review".
export async function listMyOrders(userId: string) {
  const customer = await findCustomer(userId);
  if (!customer) return [];
  await Promise.all([checkMyPayments(customer.id), releaseUnpaidOrders()]);

  const [orders, reviews] = await Promise.all([
    db.orm.public.CustomerOrder.where({ customerId: customer.id })
      .include("delivery", (delivery) =>
        delivery.include("rider", (rider) => rider.include("riderLocation")),
      )
      .include("items", (items) => items.include("product"))
      .include("cakeRequest")
      .orderBy((order) => order.id.desc())
      .all(),
    db.orm.public.ProductReview.where({ customerId: customer.id }).all(),
  ]);

  // One review per product, so the same review shows on every order with it
  const reviewByProduct = new Map(
    await Promise.all(
      reviews.map(
        async (review) => [review.productId, await toOwnReview(review)] as const,
      ),
    ),
  );

  return Promise.all(
    orders.map(async (order) => {
      const items = await Promise.all(
        order.items.map(async (item) => ({
          productId: item.productId,
          name: item.product.name,
          // A custom cake shows the customer's photo and can't be rated
          customCake: item.product.customCake,
          image: item.product.customCake
            ? order.cakeRequest?.photoKey
              ? await productImageUrl(order.cakeRequest.photoKey)
              : null
            : await productImageUrl(item.product.image),
          quantity: item.quantity,
          unitPrice: Number(item.unitPrice),
          message: item.message,
          myReview: reviewByProduct.get(item.productId) ?? null,
        })),
      );

      return {
        id: order.id,
        orderId: order.orderId,
        status: order.status,
        paymentMethod: order.paymentMethod,
        // Null for cash on delivery
        payment:
          order.paymentMethod === "cod"
            ? null
            : {
                paid: !!order.paidAt,
                refunded: !!order.refundedAt,
                // To pay, while the order still waits for it
                checkoutUrl: isUnpaid(order) ? order.checkoutUrl : null,
                payBy: order.payBy,
              },
        createdAt: order.createdAt,
        total: orderTotalCents(order) / 100,
        delivery: order.delivery && {
          recipientName: order.delivery.recipientName,
          street: order.delivery.street,
          barangay: order.delivery.barangay,
          city: order.delivery.city,
          province: order.delivery.province,
          latitude: order.delivery.latitude,
          longitude: order.delivery.longitude,
          outForDeliveryAt: order.delivery.outForDeliveryAt,
          rider: order.delivery.rider && {
            // Customers only see the rider's first name
            firstName: order.delivery.rider.name.split(" ")[0],
            // and where they are only while this order is on its way
            location:
              order.status === ORDER_OUT_FOR_DELIVERY
                ? riderPosition(order.delivery.rider.riderLocation)
                : null,
          },
          // The rider is about 500 m away (customers get a text too)
          riderNear:
            order.status === ORDER_OUT_FOR_DELIVERY &&
            !!order.delivery.nearNotifiedAt,
        },
        items,
      };
    }),
  );
}