import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  addAddress,
  addProduct,
  boholAddress,
  db,
  findProduct,
  request,
  signIn,
  startApi,
} from "./helpers.js";

startApi();

// Places an order through the API and returns its row id
async function placeOrder(
  cookie: string,
  items: { productId: number; quantity: number }[],
) {
  const { status, body } = await request("/orders", {
    method: "POST",
    cookie,
    body: { items, addressId: await addAddress(cookie), paymentMethod: "cod" },
  });

  if (status !== 201) throw new Error(`Could not place the order: ${status}`);
  const order = await db.orm.public.CustomerOrder.where({ orderId: body.orderId }).first();
  return order!.id;
}

function cancel(cookie: string, id: number | string) {
  return request(`/orders/${id}/cancel`, { method: "POST", cookie });
}

describe("GET /orders/mine", () => {
  test("needs a signed-in customer", async () => {
    const { status } = await request("/orders/mine");

    assert.equal(status, 401);
  });

  test("is empty for a new customer", async () => {
    const { status, body } = await request("/orders/mine", { cookie: await signIn() });

    assert.equal(status, 200);
    assert.deepEqual(body, []);
  });

  test("shows the order with its items, delivery and total including shipping", async () => {
    const cookie = await signIn();
    const cake = await addProduct({ name: "Ube Cake", price: "450.50", stock: 5 });
    const tart = await addProduct({ name: "Egg Tart", price: "60.00", stock: 10 });
    const id = await placeOrder(cookie, [
      { productId: cake.id, quantity: 2 },
      { productId: tart.id, quantity: 3 },
    ]);

    const { body } = await request("/orders/mine", { cookie });

    assert.equal(body.length, 1);
    const [order] = body;
    assert.equal(order.id, id);
    assert.equal(order.status, "In process");
    assert.equal(order.paymentMethod, "cod");
    // 2 × 450.50 + 3 × 60.00 + 50.00 shipping
    assert.equal(order.total, 1131);
    assert.deepEqual(
      order.items.map(({ productId, name, quantity, unitPrice, myReview }: Record<string, unknown>) => ({
        productId,
        name,
        quantity,
        unitPrice,
        myReview,
      })),
      [
        { productId: cake.id, name: "Ube Cake", quantity: 2, unitPrice: 450.5, myReview: null },
        { productId: tart.id, name: "Egg Tart", quantity: 3, unitPrice: 60, myReview: null },
      ],
    );
    assert.equal(order.delivery.recipientName, boholAddress.recipientName);
    assert.equal(order.delivery.barangay, boholAddress.barangay);
    assert.equal(order.delivery.rider, null);
    assert.equal(order.delivery.riderNear, false);
  });

  test("keeps the price paid after the product's price changes", async () => {
    const cookie = await signIn();
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    await placeOrder(cookie, [{ productId: cake.id, quantity: 1 }]);
    await db.orm.public.Product.where({ id: cake.id }).update({ price: "999.00" });

    const { body } = await request("/orders/mine", { cookie });

    assert.equal(body[0].items[0].unitPrice, 450);
    assert.equal(body[0].total, 500);
  });

  test("lists the newest order first", async () => {
    const cookie = await signIn();
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    const first = await placeOrder(cookie, [{ productId: cake.id, quantity: 1 }]);
    const second = await placeOrder(cookie, [{ productId: cake.id, quantity: 1 }]);

    const { body } = await request("/orders/mine", { cookie });

    assert.deepEqual(body.map(({ id }: { id: number }) => id), [second, first]);
  });

  test("only shows the signed-in customer's own orders", async () => {
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    await placeOrder(await signIn("Someone Else"), [{ productId: cake.id, quantity: 1 }]);

    const { body } = await request("/orders/mine", { cookie: await signIn() });

    assert.deepEqual(body, []);
  });
});

describe("POST /orders/:id/cancel", () => {
  test("cancels an order that is still in process and puts the stock back", async () => {
    const cookie = await signIn();
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    const id = await placeOrder(cookie, [{ productId: cake.id, quantity: 2 }]);

    const { status, body } = await cancel(cookie, id);

    assert.equal(status, 200);
    assert.equal(body.id, id);
    assert.equal(body.status, "Cancelled");
    const product = await findProduct(cake.id);
    assert.equal(product?.stock, 5);
    assert.equal(product?.sold, 0);
  });

  test("can't cancel twice", async () => {
    const cookie = await signIn();
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    const id = await placeOrder(cookie, [{ productId: cake.id, quantity: 2 }]);
    await cancel(cookie, id);

    const { status, body } = await cancel(cookie, id);

    assert.equal(status, 409);
    assert.deepEqual(body, { message: "This order is already cancelled." });
    assert.equal((await findProduct(cake.id))?.stock, 5);
  });

  for (const status of ["Baking", "Out for delivery", "Done"] as const) {
    test(`can't cancel once the order is ${status}`, async () => {
      const cookie = await signIn();
      const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
      const id = await placeOrder(cookie, [{ productId: cake.id, quantity: 2 }]);
      await db.orm.public.CustomerOrder.where({ id }).update({ status });

      const response = await cancel(cookie, id);

      assert.equal(response.status, 409);
      assert.deepEqual(response.body, {
        message: "We've already started on this order, so it can't be cancelled anymore.",
      });
      assert.equal((await findProduct(cake.id))?.stock, 3);
    });
  }

  test("can't cancel another customer's order", async () => {
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    const id = await placeOrder(await signIn("Someone Else"), [{ productId: cake.id, quantity: 1 }]);

    const { status } = await cancel(await signIn(), id);

    assert.equal(status, 404);
    assert.equal((await findProduct(cake.id))?.stock, 4);
  });

  test("404s for an invalid order id", async () => {
    const { status } = await cancel(await signIn(), "abc");

    assert.equal(status, 404);
  });

  test("needs a signed-in customer", async () => {
    const { status } = await cancel("", 1);

    assert.equal(status, 401);
  });
});

describe("GET /admin/orders", () => {
  test("lists open orders and orders from the last 90 days, not older finished ones", async () => {
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 10 });
    const customer = await signIn();
    // One customer can only have 3 open orders
    const other = await signIn("Someone Else");
    const [recent, oldOpen, oldDone, oldCancelled] = [
      await placeOrder(customer, [{ productId: cake.id, quantity: 1 }]),
      await placeOrder(customer, [{ productId: cake.id, quantity: 1 }]),
      await placeOrder(other, [{ productId: cake.id, quantity: 1 }]),
      await placeOrder(other, [{ productId: cake.id, quantity: 1 }]),
    ];
    const longAgo = new Date(Date.now() - 100 * 24 * 60 * 60 * 1000);
    await db.orm.public.CustomerOrder.where({ id: oldOpen }).update({ createdAt: longAgo, status: "Baking" });
    await db.orm.public.CustomerOrder.where({ id: oldDone }).update({ createdAt: longAgo, status: "Done" });
    await db.orm.public.CustomerOrder.where({ id: oldCancelled }).update({ createdAt: longAgo, status: "Cancelled" });

    const admin = await signIn("Shop Admin");
    await db.orm.public.User.where({ name: "Shop Admin" }).update({ role: "ADMIN" });
    const { status, body } = await request("/admin/orders", { cookie: admin });

    assert.equal(status, 200);
    assert.deepEqual(body.map(({ id }: { id: number }) => id), [oldOpen, recent]);
  });
});
