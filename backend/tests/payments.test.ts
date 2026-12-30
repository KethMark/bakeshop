// GCash and card payments, against a stand-in for PayMongo that keeps
// checkout pages in memory
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, beforeEach, describe, test } from "node:test";

import {
  addAddress,
  addProduct,
  db,
  findProduct,
  origin,
  request,
  signIn,
  startApi,
} from "./helpers.js";

type Checkout = {
  status: "active" | "expired";
  // "processing" is a payment that hasn't finished yet
  payment: "none" | "processing" | "paid";
  method: string;
  amount: number;
};

const checkouts = new Map<string, Checkout>();
let refunds: { payment_id: string; amount: number }[] = [];
// Requests to these paths fail with this status
let broken: { path: string; status: number } | null = null;

const payMongo = createServer(async (req, res) => {
  let text = "";
  for await (const chunk of req) text += chunk;
  const sent = text ? JSON.parse(text).data.attributes : {};
  const path = req.url!.replace("/v1", "");
  const reply = (status: number, data: unknown) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(status < 400 ? { data } : { errors: [{ detail: data }] }));
  };

  if (broken && path.startsWith(broken.path)) return reply(broken.status, "Broken");
  if (req.headers.authorization !== `Basic ${Buffer.from("sk_test_x:").toString("base64")}`) {
    return reply(401, "Wrong key");
  }

  if (path === "/refunds") {
    refunds.push(sent);
    return reply(200, { attributes: { status: "pending" } });
  }
  if (path.startsWith("/payments/")) return reply(200, { attributes: { refunds: [] } });

  let id = path.split("/")[2];
  if (!id) {
    id = `cs_${checkouts.size + 1}`;
    checkouts.set(id, {
      status: "active",
      payment: "none",
      method: sent.payment_method_types.join(),
      amount: sent.line_items[0].amount,
    });
  }
  const checkout = checkouts.get(id)!;
  if (path.endsWith("/expire")) {
    if (checkout.status === "expired" || checkout.payment !== "none") {
      return reply(400, "Can't expire");
    }
    checkout.status = "expired";
  }
  return reply(200, {
    id,
    attributes: {
      checkout_url: `https://checkout.test/${id}`,
      status: checkout.status,
      payments:
        checkout.payment === "none"
          ? []
          : [{ id: `pay_${id}`, attributes: { status: checkout.payment } }],
    },
  });
});
await new Promise<void>((resolve) => payMongo.listen(0, "127.0.0.1", resolve));

startApi({
  PAYMONGO_API_URL: `http://127.0.0.1:${(payMongo.address() as AddressInfo).port}`,
  PAYMONGO_SECRET_KEY: "sk_test_x",
  PAYMONGO_WEBHOOK_SECRET: "whsk_x",
});
after(() => payMongo.close());
beforeEach(() => {
  checkouts.clear();
  refunds = [];
  broken = null;
});

// A customer who ordered 2 of 5 cakes, paying online, with 3 in the cart
async function orderOnline(paymentMethod = "gcash") {
  const cookie = await signIn();
  const addressId = await addAddress(cookie);
  const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
  await request("/cart/items", {
    method: "POST",
    cookie,
    body: { productId: cake.id, quantity: 3 },
  });
  const placed = await request("/orders", {
    method: "POST",
    cookie,
    body: {
      items: [{ productId: cake.id, quantity: 2 }],
      addressId,
      paymentMethod,
      total: 950,
    },
  });
  const order = await db.orm.public.CustomerOrder.first();
  return { cookie, cake, placed, id: order!.id, checkoutId: order!.checkoutId! };
}

async function myOrder(cookie: string) {
  return (await request("/orders/mine", { cookie })).body[0];
}

async function adminCookie() {
  const cookie = await signIn("Shop Admin");
  await db.orm.public.User.where({ name: "Shop Admin" }).update({ role: "ADMIN" });
  return cookie;
}

async function adminOrders(cookie: string) {
  return (await request("/admin/orders", { cookie })).body;
}

function passDeadline(id: number) {
  return db.orm.public.CustomerOrder.where({ id }).update({
    payBy: new Date(Date.now() - 1000),
  });
}

function webhook(message: object, secret = "whsk_x") {
  const body = JSON.stringify(message);
  const signature = createHmac("sha256", secret).update(`123.${body}`).digest("hex");
  return fetch(`${origin}/api/v1/payments/webhook`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "paymongo-signature": `t=123,te=${signature},li=`,
    },
    body,
  });
}

describe("paying online", () => {
  test("opens a page for the chosen method and the order's total", async () => {
    const { placed, checkoutId } = await orderOnline("card");

    assert.equal(placed.status, 201);
    assert.equal(placed.body.checkoutUrl, `https://checkout.test/${checkoutId}`);
    // 2 x 450 + 50 delivery, in centavos
    assert.deepEqual(checkouts.get(checkoutId), {
      status: "active",
      payment: "none",
      method: "card",
      amount: 95000,
    });
  });

  test("holds the stock and hides the order from the shop until it's paid", async () => {
    const { cookie, cake, id, checkoutId } = await orderOnline();
    const admin = await adminCookie();

    assert.equal((await findProduct(cake.id))?.stock, 3);
    assert.deepEqual(await adminOrders(admin), []);
    const baking = await request(`/admin/orders/${id}/status`, {
      method: "PATCH",
      cookie: admin,
      body: { status: "Baking" },
    });
    assert.equal(baking.status, 409);
    const waiting = await myOrder(cookie);
    assert.equal(waiting.payment.paid, false);
    assert.equal(waiting.payment.checkoutUrl, `https://checkout.test/${checkoutId}`);
    assert.equal((await request("/cart", { cookie })).body[0].quantity, 3);

    checkouts.get(checkoutId)!.payment = "paid";

    const paid = await myOrder(cookie);
    assert.equal(paid.payment.paid, true);
    assert.equal(paid.payment.checkoutUrl, null);
    assert.equal((await request("/cart", { cookie })).body[0].quantity, 1);
    assert.equal((await adminOrders(admin)).length, 1);
  });

  test("gives the stock back when PayMongo can't open a page", async () => {
    broken = { path: "/checkout_sessions", status: 500 };

    const { placed, cake, cookie } = await orderOnline();

    assert.equal(placed.status, 409);
    assert.equal((await findProduct(cake.id))?.stock, 5);
    assert.equal((await request("/cart", { cookie })).body[0].quantity, 3);
  });
});

describe("PayMongo's message", () => {
  for (const [shape, message] of [
    ["new", (id: string) => ({ data: { type: "checkout_session.payment.paid", data: { id } } })],
    ["old", (id: string) => ({ data: { attributes: { type: "checkout_session.payment.paid", data: { id } } } })],
  ] as const) {
    test(`marks the order paid, once (${shape} shape)`, async () => {
      const { id, checkoutId, cookie } = await orderOnline();
      checkouts.get(checkoutId)!.payment = "paid";

      const answers = await Promise.all([
        webhook(message(checkoutId)),
        webhook(message(checkoutId)),
      ]);

      assert.deepEqual(answers.map(({ status }) => status), [200, 200]);
      const order = await db.orm.public.CustomerOrder.where({ id }).first();
      assert.ok(order?.paidAt);
      assert.equal(order.paymentId, `pay_${checkoutId}`);
      assert.equal((await request("/cart", { cookie })).body[0].quantity, 1);
    });
  }

  test("is refused with a wrong signature", async () => {
    const { id, checkoutId } = await orderOnline();
    checkouts.get(checkoutId)!.payment = "paid";

    const { status } = await webhook({ data: { data: { id: checkoutId } } }, "wrong");

    assert.equal(status, 401);
    assert.equal((await db.orm.public.CustomerOrder.where({ id }).first())?.paidAt, null);
  });

  test("doesn't count without a payment on the page", async () => {
    const { id, checkoutId } = await orderOnline();

    await webhook({ data: { data: { id: checkoutId } } });

    assert.equal((await db.orm.public.CustomerOrder.where({ id }).first())?.paidAt, null);
  });
});

describe("an order nobody paid", () => {
  test("is cancelled after the deadline and its stock goes back", async () => {
    const { cookie, cake, id, checkoutId } = await orderOnline();
    await passDeadline(id);

    // Loading the menu is enough
    const menu = await request("/products");

    assert.equal(menu.body[0].stock, 5);
    assert.equal(checkouts.get(checkoutId)!.status, "expired");
    assert.equal((await myOrder(cookie)).status, "Cancelled");
    assert.equal((await findProduct(cake.id))?.sold, 0);
    assert.deepEqual(await adminOrders(await adminCookie()), []);
  });

  test("is only released once when several people load the menu", async () => {
    const { cake, id } = await orderOnline();
    await passDeadline(id);

    await Promise.all([request("/products"), request("/products"), request("/products")]);

    assert.equal((await findProduct(cake.id))?.stock, 5);
  });

  test("is kept if it was paid after all", async () => {
    const { cookie, cake, id, checkoutId } = await orderOnline();
    checkouts.get(checkoutId)!.payment = "paid";
    await passDeadline(id);

    await request("/products");

    const order = await myOrder(cookie);
    assert.equal(order.status, "In process");
    assert.equal(order.payment.paid, true);
    assert.equal((await findProduct(cake.id))?.stock, 3);
  });

  test("is kept while PayMongo can't be reached", async () => {
    const { cake, id } = await orderOnline();
    await passDeadline(id);
    broken = { path: "/checkout_sessions", status: 500 };

    assert.equal((await request("/products")).status, 200);
    assert.equal((await findProduct(cake.id))?.stock, 3);
  });
});

describe("cancelling", () => {
  test("an unpaid order closes its payment page and refunds nothing", async () => {
    const { cookie, cake, id, checkoutId } = await orderOnline();

    const { status } = await request(`/orders/${id}/cancel`, { method: "POST", cookie });

    assert.equal(status, 200);
    assert.equal(checkouts.get(checkoutId)!.status, "expired");
    assert.equal((await findProduct(cake.id))?.stock, 5);
    assert.deepEqual(refunds, []);
  });

  test("waits while a payment is going through", async () => {
    const { cookie, id, checkoutId } = await orderOnline();
    checkouts.get(checkoutId)!.payment = "processing";

    const { status } = await request(`/orders/${id}/cancel`, { method: "POST", cookie });

    assert.equal(status, 409);
    assert.equal((await myOrder(cookie)).status, "In process");
  });

  test("a paid order refunds all of it, once", async () => {
    const { cookie, id, checkoutId, cake } = await orderOnline();
    checkouts.get(checkoutId)!.payment = "paid";

    await request(`/orders/${id}/cancel`, { method: "POST", cookie });
    await request(`/orders/${id}/cancel`, { method: "POST", cookie });

    assert.equal(refunds.length, 1);
    assert.equal(refunds[0]?.payment_id, `pay_${checkoutId}`);
    assert.equal(refunds[0]?.amount, 95000);
    const order = await myOrder(cookie);
    assert.equal(order.status, "Cancelled");
    assert.equal(order.payment.refunded, true);
    assert.equal((await findProduct(cake.id))?.stock, 5);
  });

  test("by the shop refunds too, and tries again if PayMongo refuses", async () => {
    const { cookie, id, checkoutId } = await orderOnline();
    checkouts.get(checkoutId)!.payment = "paid";
    await myOrder(cookie);
    const admin = await adminCookie();
    broken = { path: "/refunds", status: 400 };

    const { status } = await request(`/admin/orders/${id}/status`, {
      method: "PATCH",
      cookie: admin,
      body: { status: "Cancelled" },
    });

    assert.equal(status, 200);
    assert.equal((await adminOrders(admin))[0].refunded, false);
    broken = null;
    assert.equal((await adminOrders(admin))[0].refunded, true);
    assert.equal(refunds.length, 1);
  });

  test("a payment that lands on a cancelled order is refunded", async () => {
    const { id, checkoutId } = await orderOnline();
    await db.orm.public.CustomerOrder.where({ id }).update({ status: "Cancelled" });
    checkouts.get(checkoutId)!.payment = "paid";

    await webhook({ data: { data: { id: checkoutId } } });

    assert.equal(refunds.length, 1);
  });
});

describe("order limits", () => {
  async function customer() {
    const cookie = await signIn();
    const addressId = await addAddress(cookie);
    const tart = await addProduct({ name: "Egg Tart", price: "40.00", stock: 500 });
    const order = (quantity: number, paymentMethod = "gcash") =>
      request("/orders", {
        method: "POST",
        cookie,
        body: {
          items: [{ productId: tart.id, quantity }],
          addressId,
          paymentMethod,
        },
      });
    const waiting = () =>
      db.orm.public.CustomerOrder.where({ status: "In process" })
        .where((row) => row.paidAt.isNull())
        .all();
    return { cookie, tart, order, waiting };
  }

  test("a customer can have 2 orders waiting for payment", async () => {
    const { cookie, order, waiting } = await customer();
    assert.equal((await order(1)).status, 201);
    assert.equal((await order(1)).status, 201);

    const third = await order(1);
    assert.equal(third.status, 409);
    assert.equal(
      third.body.message,
      "You have 2 orders waiting for payment. Pay for one or cancel one on My orders first.",
    );

    // A paid one doesn't count, even before PayMongo's message arrives
    checkouts.get((await waiting())[0]!.checkoutId!)!.payment = "paid";
    assert.equal((await order(1)).status, 201);
    assert.equal((await order(1)).status, 409);

    const { id } = (await waiting())[0]!;
    await request(`/orders/${id}/cancel`, { method: "POST", cookie });
    assert.equal((await order(1)).status, 201);
  });

  test("only 2 of several sent at the same moment go through", async () => {
    const { tart, order } = await customer();
    const placed = await Promise.all(Array.from({ length: 5 }, () => order(3)));

    assert.deepEqual(
      placed.map(({ status }) => status).toSorted(),
      [201, 201, 409, 409, 409],
    );
    assert.equal((await findProduct(tart.id))?.stock, 494);
  });

  test("an online order can have 50 pieces", async () => {
    const { order } = await customer();
    assert.equal((await order(50)).status, 201);

    const tooMany = await order(51);
    assert.equal(tooMany.status, 409);
    assert.equal(
      tooMany.body.message,
      "You can order up to 50 pieces online at a time. For a bigger order, please contact us.",
    );
  });

  test("a big cash on delivery order is sent to online payment", async () => {
    const { order } = await customer();
    const refused = await order(21, "cod");
    assert.equal(refused.status, 409);
    assert.equal(
      refused.body.message,
      "Cash on delivery is for up to 20 pieces in total. Please pay for this order by GCash or card.",
    );
    // Too big to pay online too
    assert.match((await order(51, "cod")).body.message, /up to 50 pieces online/);
    // Unpaid online orders don't use up cash on delivery
    assert.equal((await order(50)).status, 201);
    assert.equal((await order(1, "cod")).status, 201);
    assert.equal(
      (await order(20, "cod")).body.message,
      "You have 1 piece in open cash on delivery orders, so you can order up to 19 more. Or pay for this order by GCash or card.",
    );
    assert.equal((await order(19, "cod")).status, 201);
    assert.equal(
      (await order(1, "cod")).body.message,
      "You have 20 pieces in open cash on delivery orders. You can order again once an order is delivered or cancelled. Or pay for this order by GCash or card.",
    );
  });
});
