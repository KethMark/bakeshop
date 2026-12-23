import { createHmac, timingSafeEqual } from "node:crypto";

import { db } from "../prisma/db.js";
import { takeOutOfCart } from "./cart.service.js";
import { ORDER_CANCELLED, ORDER_IN_PROCESS } from "./order-status.js";
import { orderTotalCents, returnStock, type PricedOrder } from "./order.service.js";

// GCash and card payments through PayMongo's hosted checkout page. Turned on
// by PAYMONGO_SECRET_KEY: a sk_test_ key only takes PayMongo's test payments.
//
// An order paid online is saved first, holding its stock, and only counts
// once PayMongo says it's paid: until then the shop doesn't see it.

// How long an unpaid order holds its stock
const HOLD_MINUTES = 30;

const TIMEOUT_MS = 8_000;

export type OnlinePaymentMethod = "gcash" | "card";

type CheckoutSession = {
  id: string;
  attributes: {
    checkout_url: string;
    status: string;
    payments?: { id: string; attributes: { status: string } }[];
  };
};

type Refund = { attributes: { status: string } };

type OrderPayment = {
  id: number;
  checkoutId: string | null;
};

export function onlinePaymentsOn() {
  return !!process.env["PAYMONGO_SECRET_KEY"];
}

// Placed, but not an order for the shop yet (or ever, if it was cancelled)
export function isUnpaid(order: { paymentMethod: string; paidAt: Date | null }) {
  return order.paymentMethod !== "cod" && !order.paidAt;
}

export function paymentDeadline() {
  return new Date(Date.now() + HOLD_MINUTES * 60 * 1000);
}

// data is null when PayMongo refused, for the caller to decide what it means.
// Throws when PayMongo can't be reached or has a problem of its own.
async function payMongo<T>(
  method: "GET" | "POST",
  path: string,
  attributes?: object,
  idempotencyKey?: string,
) {
  const api = process.env["PAYMONGO_API_URL"] ?? "https://api.paymongo.com";
  const response = await fetch(`${api}/v1${path}`, {
    method,
    headers: {
      authorization: `Basic ${Buffer.from(`${process.env["PAYMONGO_SECRET_KEY"]}:`).toString("base64")}`,
      ...(attributes && { "content-type": "application/json" }),
      ...(idempotencyKey && { "idempotency-key": idempotencyKey }),
    },
    ...(attributes && { body: JSON.stringify({ data: { attributes } }) }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (response.ok) {
    const { data } = (await response.json()) as { data: T };
    return { data, error: null };
  }

  const error = `PayMongo answered ${response.status}: ${await response.text()}`;
  if (response.status >= 500 || response.status === 401 || response.status === 429) {
    throw new Error(error);
  }
  return { data: null, error };
}

async function getCheckout(checkoutId: string) {
  const { data, error } = await payMongo<CheckoutSession>(
    "GET",
    `/checkout_sessions/${checkoutId}`,
  );
  if (!data) throw new Error(error);
  return data;
}

// Opens the page where the customer pays for a new order, with only the
// method they picked at checkout, and returns its address
export async function startPayment(
  order: PricedOrder & { id: number; orderId: string },
  method: OnlinePaymentMethod,
) {
  const origin = process.env["FRONTEND_ORIGIN"] ?? "http://localhost:3000";
  const back = `${origin}/checkout/success?order=${order.orderId}`;

  const { data, error } = await payMongo<CheckoutSession>(
    "POST",
    "/checkout_sessions",
    {
      // Items and delivery in one line, so it always matches our total
      line_items: [
        {
          name: `Whiskly order ${order.orderId}`,
          amount: orderTotalCents(order),
          currency: "PHP",
          quantity: 1,
        },
      ],
      payment_method_types: [method],
      reference_number: order.orderId,
      success_url: `${back}&paid=1`,
      cancel_url: back,
    },
    `checkout-${order.orderId}`,
  );
  if (!data) throw new Error(error);

  await db.orm.public.CustomerOrder.where({ id: order.id }).update({
    checkoutId: data.id,
    checkoutUrl: data.attributes.checkout_url,
  });
  return data.attributes.checkout_url;
}

// Marks the order paid if its checkout page has a payment. Returns whether
// it's paid.
async function savePayment(order: OrderPayment, checkout: CheckoutSession) {
  const payment = checkout.attributes.payments?.find(
    ({ attributes }) => attributes.status === "paid",
  );
  if (!payment) return false;

  const paid = await db.transaction(async (tx) => {
    // Only the first of the webhook and the customer coming back does this
    const saved = await tx.orm.public.CustomerOrder.where({ id: order.id })
      .where((row) => row.paidAt.isNull())
      .update({ paidAt: new Date(), paymentId: payment.id });
    if (!saved) return null;

    const items = await tx.orm.public.OrderItem.where({ orderId: order.id }).all();
    await takeOutOfCart(tx, saved.customerId, items);
    return saved;
  });

  // The payment came in after the order was given up
  if (paid?.status === ORDER_CANCELLED) await refundOrder(paid.id);
  return true;
}

// Asks PayMongo whether an unpaid order has been paid
async function checkPayment(order: OrderPayment) {
  if (!order.checkoutId) return false;
  return savePayment(order, await getCheckout(order.checkoutId));
}

// Closes an unpaid order's payment page, then cancels the order and puts its
// stock back. "paid" means the customer paid after all, and "busy" that a
// payment is going through right now; the order is kept in both cases.
export async function giveUpUnpaid(order: OrderPayment) {
  if (order.checkoutId) {
    const { data } = await payMongo<CheckoutSession>(
      "POST",
      `/checkout_sessions/${order.checkoutId}/expire`,
    );
    // PayMongo refuses when there is a payment, or it was closed before
    if (!data) {
      const checkout = await getCheckout(order.checkoutId);
      if (await savePayment(order, checkout)) return "paid";
      if (checkout.attributes.status !== "expired") return "busy";
    }
  }

  await db.transaction(async (tx) => {
    const cancelled = await tx.orm.public.CustomerOrder.where({
      id: order.id,
      status: ORDER_IN_PROCESS,
    })
      .where((row) => row.paidAt.isNull())
      .update({ status: ORDER_CANCELLED });
    if (cancelled) await returnStock(tx, order.id);
  });
  return "cancelled";
}

// Unpaid orders past their deadline go back on the shelf. There is no timer
// for this: it runs when the menu, an order or the admin Orders page needs
// the right stock. Never throws, so PayMongo being down can't stop those.
export async function releaseUnpaidOrders() {
  const expired = await db.orm.public.CustomerOrder.where({
    status: ORDER_IN_PROCESS,
  })
    .where((order) => order.paidAt.isNull())
    .where((order) => order.payBy.lt(new Date()))
    .all();

  await Promise.all(
    expired.map((order) =>
      giveUpUnpaid(order).catch((error: unknown) =>
        console.error(`Could not release ${order.orderId}:`, error),
      ),
    ),
  );
}

// Catches up on a customer's unpaid orders when they look at their orders,
// so a payment shows even if PayMongo's message was late
export async function checkMyPayments(customerId: number) {
  const waiting = await db.orm.public.CustomerOrder.where({
    customerId,
    status: ORDER_IN_PROCESS,
  })
    .where((order) => order.paidAt.isNull())
    .where((order) => order.payBy.gte(new Date()))
    .all();

  await Promise.all(
    waiting.map((order) =>
      checkPayment(order).catch((error: unknown) =>
        console.error(`Could not check the payment of ${order.orderId}:`, error),
      ),
    ),
  );
}

// PayMongo's message that a checkout page was paid. The message only says
// where to look: the payment itself is read from PayMongo.
export async function handleCheckoutPaid(checkoutId: string) {
  const order = await db.orm.public.CustomerOrder.where({ checkoutId }).first();
  if (order) await checkPayment(order);
}

// Whether a message really comes from PayMongo. The header looks like
// "t=1700000000,te=<test signature>,li=<live signature>".
export function isFromPayMongo(rawBody: Buffer, header: string | undefined) {
  const secret = process.env["PAYMONGO_WEBHOOK_SECRET"];
  if (!secret || !header) return false;

  const parts = new Map(
    header.split(",").map((part) => {
      const [key = "", value = ""] = part.trim().split("=");
      return [key, value] as const;
    }),
  );
  const expected = createHmac("sha256", secret)
    .update(`${parts.get("t")}.`)
    .update(rawBody)
    .digest();

  return [parts.get("te"), parts.get("li")].some((signature) => {
    const given = Buffer.from(signature ?? "", "hex");
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

// Sends a cancelled order's money back in full. If PayMongo can't do it now
// (for example, the shop's balance is too low) the order stays "refund on the
// way" and the admin Orders page tries again.
export async function refundOrder(id: number) {
  const order = await db.orm.public.CustomerOrder.where({ id })
    .include("items")
    .first();
  if (!order?.paymentId || order.refundedAt) return;

  try {
    const { data, error } = await payMongo<Refund>(
      "POST",
      "/refunds",
      {
        amount: orderTotalCents(order),
        payment_id: order.paymentId,
        reason: "others",
        notes: `Order ${order.orderId} was cancelled`,
      },
      // PayMongo repeats its answer for a key, even a refusal, so a later
      // try needs a new one. It never refunds more than was paid.
      `refund-${order.orderId}-${new Date().toISOString().slice(0, 13)}`,
    );

    if (!data || data.attributes.status === "failed") {
      // An earlier try may have gone through without us hearing back
      const payment = await payMongo<{ attributes: { refunds?: Refund[] } }>(
        "GET",
        `/payments/${order.paymentId}`,
      );
      const refunded = payment.data?.attributes.refunds?.some(
        ({ attributes }) => attributes.status !== "failed",
      );
      if (!refunded) throw new Error(error ?? "PayMongo couldn't refund it.");
    }

    await db.orm.public.CustomerOrder.where({ id }).update({
      refundedAt: new Date(),
    });
  } catch (error) {
    console.error(`Could not refund ${order.orderId}:`, error);
  }
}

export async function retryRefunds() {
  const owed = await db.orm.public.CustomerOrder.where({
    status: ORDER_CANCELLED,
  })
    .where((order) => order.paymentId.isNotNull())
    .where((order) => order.refundedAt.isNull())
    .all();

  await Promise.all(owed.map(({ id }) => refundOrder(id)));
}
