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

function placeOrder(cookie: string, body: unknown) {
  return request("/orders", { method: "POST", cookie, body });
}

// A signed-in customer with a saved Bohol address and a cake in stock
async function readyToCheckOut({ stock = 5, price = "450.00" } = {}) {
  const cookie = await signIn();
  const addressId = await addAddress(cookie);
  const cake = await addProduct({ name: "Ube Cake", price, stock });
  return { cookie, addressId, cake };
}

async function findOrder(orderId: string) {
  return db.orm.public.CustomerOrder.where({ orderId })
    .include("delivery")
    .include("items")
    .first();
}

describe("POST /addresses (checkout address)", () => {
  test("saves a Bohol address with a map pin", async () => {
    const { status, body } = await request("/addresses", {
      method: "POST",
      cookie: await signIn(),
      body: boholAddress,
    });

    assert.equal(status, 201);
    assert.equal(typeof body.id, "number");
    assert.equal(body.barangay, "Sawang");
    assert.equal(body.customerId, undefined);
  });

  for (const [what, change] of [
    ["a barangay outside the city", { barangay: "Not A Barangay" }],
    ["a city outside Bohol", { city: "Cebu City", barangay: "Lahug", province: "Cebu" }],
    ["a pin outside Bohol", { latitude: 14.5995, longitude: 120.9842 }],
    ["a phone number in the wrong format", { phone: "12345" }],
    ["no recipient", { recipientName: "" }],
  ] as const) {
    test(`rejects ${what}`, async () => {
      const { status } = await request("/addresses", {
        method: "POST",
        cookie: await signIn(),
        body: { ...boholAddress, ...change },
      });

      assert.equal(status, 422);
    });
  }
});

describe("POST /orders", () => {
  test("places a cash on delivery order", async () => {
    const { cookie, addressId, cake } = await readyToCheckOut();

    const { status, body } = await placeOrder(cookie, {
      items: [{ productId: cake.id, quantity: 2 }],
      addressId,
      paymentMethod: "cod",
    });

    assert.equal(status, 201);
    assert.match(body.orderId, new RegExp(`^ORD-${new Date().getFullYear()}-[0-9A-F]{10}$`));

    const order = await findOrder(body.orderId);
    assert.equal(order?.status, "In process");
    assert.equal(order?.paymentMethod, "cod");
    assert.deepEqual(
      order?.items.map(({ productId, quantity, unitPrice }) => ({
        productId,
        quantity,
        unitPrice: String(unitPrice),
      })),
      [{ productId: cake.id, quantity: 2, unitPrice: "450.00" }],
    );
  });

  test("copies the address and pin onto the order", async () => {
    const { cookie, addressId, cake } = await readyToCheckOut();

    const { body } = await placeOrder(cookie, {
      items: [{ productId: cake.id, quantity: 1 }],
      addressId,
      paymentMethod: "cod",
    });

    const { delivery } = (await findOrder(body.orderId))!;
    assert.deepEqual(
      {
        recipientName: delivery?.recipientName,
        street: delivery?.street,
        barangay: delivery?.barangay,
        city: delivery?.city,
        province: delivery?.province,
        phone: delivery?.phone,
        latitude: delivery?.latitude,
        longitude: delivery?.longitude,
      },
      {
        recipientName: boholAddress.recipientName,
        street: boholAddress.street,
        barangay: boholAddress.barangay,
        city: boholAddress.city,
        province: boholAddress.province,
        phone: boholAddress.phone,
        latitude: boholAddress.latitude,
        longitude: boholAddress.longitude,
      },
    );
  });

  test("takes the units off the stock and counts them as sold", async () => {
    const { cookie, addressId, cake } = await readyToCheckOut({ stock: 5 });

    await placeOrder(cookie, {
      items: [{ productId: cake.id, quantity: 2 }],
      addressId,
      paymentMethod: "cod",
    });

    const product = await findProduct(cake.id);
    assert.equal(product?.stock, 3);
    assert.equal(product?.sold, 2);
  });

  test("takes the bought units out of the cart and keeps the rest", async () => {
    const { cookie, addressId, cake } = await readyToCheckOut({ stock: 10 });
    const tart = await addProduct({ name: "Egg Tart", price: "60.00", stock: 10 });
    await request("/cart/items", { method: "POST", cookie, body: { productId: cake.id, quantity: 3 } });
    await request("/cart/items", { method: "POST", cookie, body: { productId: tart.id, quantity: 2 } });

    await placeOrder(cookie, {
      items: [
        { productId: cake.id, quantity: 1 },
        { productId: tart.id, quantity: 2 },
      ],
      addressId,
      paymentMethod: "cod",
    });

    const cart = await request("/cart", { cookie });
    assert.deepEqual(
      cart.body.map(({ product, quantity }: { product: { id: number }; quantity: number }) => ({
        productId: product.id,
        quantity,
      })),
      [{ productId: cake.id, quantity: 2 }],
    );
  });

  test("saves the message on the cake with the order item", async () => {
    const { cookie, addressId, cake } = await readyToCheckOut();

    const { body } = await placeOrder(cookie, {
      items: [{ productId: cake.id, quantity: 1, message: "Happy birthday, Ana" }],
      addressId,
      paymentMethod: "cod",
    });

    const order = await findOrder(body.orderId);
    assert.equal(order?.items[0]?.message, "Happy birthday, Ana");
  });

  test("uses the message from the cart when the order leaves it out", async () => {
    const { cookie, addressId, cake } = await readyToCheckOut();
    await request("/cart/items", { method: "POST", cookie, body: { productId: cake.id, message: "Happy 80th, Lola" } });

    const { body } = await placeOrder(cookie, {
      items: [{ productId: cake.id, quantity: 1 }],
      addressId,
      paymentMethod: "cod",
    });

    const order = await findOrder(body.orderId);
    assert.equal(order?.items[0]?.message, "Happy 80th, Lola");
  });

  test("drops a message on a treat that doesn't take one", async () => {
    const { cookie, addressId } = await readyToCheckOut();
    const tart = await addProduct({ name: "Egg Tart", price: "60.00", stock: 5, category: "Tarts" });

    const { body } = await placeOrder(cookie, {
      items: [{ productId: tart.id, quantity: 1, message: "Hello" }],
      addressId,
      paymentMethod: "cod",
    });

    const order = await findOrder(body.orderId);
    assert.equal(order?.items[0]?.message, null);
  });

  for (const [price, quantity, fee] of [
    ["450.00", 6, "50.00"], // ₱2,700
    ["500.00", 6, "100.00"], // ₱3,000
    ["1000.00", 5, "150.00"], // ₱5,000
  ] as const) {
    test(`charges ₱${fee} shipping on a ₱${Number(price) * quantity} order`, async () => {
      const { cookie, addressId, cake } = await readyToCheckOut({ price, stock: 10 });

      const { body } = await placeOrder(cookie, {
        items: [{ productId: cake.id, quantity }],
        addressId,
        paymentMethod: "cod",
      });

      const order = await findOrder(body.orderId);
      assert.equal(String(order?.shippingFee), fee);
    });
  }

  test("refuses the whole order when one item is short, and changes nothing", async () => {
    const { cookie, addressId, cake } = await readyToCheckOut({ stock: 5 });
    const tart = await addProduct({ name: "Egg Tart", price: "60.00", stock: 1 });

    const { status, body } = await placeOrder(cookie, {
      items: [
        { productId: cake.id, quantity: 2 },
        { productId: tart.id, quantity: 2 },
      ],
      addressId,
      paymentMethod: "cod",
    });

    assert.equal(status, 409);
    assert.deepEqual(body, { message: "Not enough stock for Egg Tart." });
    assert.equal((await findProduct(cake.id))?.stock, 5);
    assert.equal((await findProduct(cake.id))?.sold, 0);
    assert.equal((await db.orm.public.CustomerOrder.all()).length, 0);
  });

  test("409s for a product that doesn't exist", async () => {
    const { cookie, addressId } = await readyToCheckOut();

    const { status, body } = await placeOrder(cookie, {
      items: [{ productId: 999, quantity: 1 }],
      addressId,
      paymentMethod: "cod",
    });

    assert.equal(status, 409);
    assert.deepEqual(body, { message: "A product in your order is no longer available." });
  });

  test("sells the last cake only once when two customers check out together", async () => {
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 1 });
    const buyers = await Promise.all(
      ["First Buyer", "Second Buyer"].map(async (name) => {
        const cookie = await signIn(name);
        return { cookie, addressId: await addAddress(cookie) };
      }),
    );

    const responses = await Promise.all(
      buyers.map(({ cookie, addressId }) =>
        placeOrder(cookie, {
          items: [{ productId: cake.id, quantity: 1 }],
          addressId,
          paymentMethod: "cod",
        }),
      ),
    );

    assert.deepEqual(responses.map(({ status }) => status).sort(), [201, 409]);
    const product = await findProduct(cake.id);
    assert.equal(product?.stock, 0);
    assert.equal(product?.sold, 1);
  });

  test("can't use another customer's address", async () => {
    const { addressId, cake } = await readyToCheckOut();

    const { status, body } = await placeOrder(await signIn("Someone Else"), {
      items: [{ productId: cake.id, quantity: 1 }],
      addressId,
      paymentMethod: "cod",
    });

    assert.equal(status, 422);
    assert.deepEqual(body, { message: "Choose a delivery address." });
    assert.equal((await findProduct(cake.id))?.stock, 5);
  });

  test("asks for a recipient on an address saved before names were collected", async () => {
    const { cookie, addressId, cake } = await readyToCheckOut();
    await db.orm.public.CustomerAddress.where({ id: addressId }).update({ recipientName: null });

    const { status, body } = await placeOrder(cookie, {
      items: [{ productId: cake.id, quantity: 1 }],
      addressId,
      paymentMethod: "cod",
    });

    assert.equal(status, 422);
    assert.deepEqual(body, { message: "Add the recipient's name to this address." });
  });

  test("refuses an old address outside Bohol", async () => {
    const { cookie, addressId, cake } = await readyToCheckOut();
    await db.orm.public.CustomerAddress.where({ id: addressId }).update({
      city: "Cebu City",
      barangay: "Lahug",
      province: "Cebu",
    });

    const { status, body } = await placeOrder(cookie, {
      items: [{ productId: cake.id, quantity: 1 }],
      addressId,
      paymentMethod: "cod",
    });

    assert.equal(status, 422);
    assert.match(body.message, /^We only deliver within Bohol for now\./);
  });

  for (const [what, change] of [
    ["GCash while the shop has no PayMongo key", { paymentMethod: "gcash" }],
    ["no items", { items: [] }],
    ["the same product twice", { items: [{ productId: 1, quantity: 1 }, { productId: 1, quantity: 2 }] }],
    ["a zero quantity", { items: [{ productId: 1, quantity: 0 }] }],
    ["no address", { addressId: undefined }],
  ] as const) {
    test(`rejects ${what}`, async () => {
      const { cookie, addressId, cake } = await readyToCheckOut();

      const { status, body } = await placeOrder(cookie, {
        items: [{ productId: cake.id, quantity: 1 }],
        addressId,
        paymentMethod: "cod",
        ...change,
      });

      assert.equal(status, 422);
      assert.deepEqual(body, { message: "Check your items, address, and payment method." });
      assert.equal((await findProduct(cake.id))?.stock, 5);
    });
  }

  test("needs a signed-in customer", async () => {
    const { status } = await placeOrder("", { items: [], addressId: 1, paymentMethod: "cod" });

    assert.equal(status, 401);
  });
});

describe("cash on delivery limits", () => {
  const order = (
    { cookie, addressId }: { cookie: string; addressId: number },
    productId: number,
    quantity = 1,
  ) =>
    placeOrder(cookie, {
      items: [{ productId, quantity }],
      addressId,
      paymentMethod: "cod",
    });

  test("a customer can have 3 open orders", async () => {
    const customer = await readyToCheckOut({ stock: 50 });
    const { cake, cookie } = customer;

    // All at once, so the count can't be beaten by sending them together
    const placed = await Promise.all(
      Array.from({ length: 5 }, () => order(customer, cake.id)),
    );
    assert.deepEqual(
      placed.map(({ status }) => status).toSorted(),
      [201, 201, 201, 409, 409],
    );
    assert.equal((await findProduct(cake.id))?.stock, 47);
    assert.match(
      placed.find(({ status }) => status === 409)!.body.message,
      /3 open cash on delivery orders/,
    );
    // Not how many pieces are left, because even a small order is refused
    assert.match(
      (await order(customer, cake.id, 18)).body.message,
      /3 open cash on delivery orders/,
    );

    // Another customer isn't affected
    const other = await signIn("Someone Else");
    assert.equal(
      (
        await order(
          { cookie: other, addressId: await addAddress(other) },
          cake.id,
        )
      ).status,
      201,
    );

    // A cancelled or delivered order makes room for another
    const { body: mine } = await request("/orders/mine", { cookie });
    await request(`/orders/${mine[0].id}/cancel`, { method: "POST", cookie });
    assert.equal((await order(customer, cake.id)).status, 201);
    await db.orm.public.CustomerOrder.where({ id: mine[1].id }).update({
      status: "Done",
    });
    assert.equal((await order(customer, cake.id)).status, 201);
    assert.equal((await order(customer, cake.id)).status, 409);
  });

  test("a customer can hold 20 pieces in total", async () => {
    const customer = await readyToCheckOut({ stock: 100 });
    const { cake, cookie, addressId } = customer;
    const tart = await addProduct({ name: "Egg Tart", price: "40.00", stock: 100 });
    const both = (cakes: number, tarts: number) =>
      placeOrder(cookie, {
        items: [
          { productId: cake.id, quantity: cakes },
          { productId: tart.id, quantity: tarts },
        ],
        addressId,
        paymentMethod: "cod",
      });
    const cancelNewest = async () => {
      const { body: mine } = await request("/orders/mine", { cookie });
      await request(`/orders/${mine[0].id}/cancel`, { method: "POST", cookie });
    };

    const tooMany = await both(10, 11);
    assert.equal(tooMany.status, 409);
    assert.equal(
      tooMany.body.message,
      "Cash on delivery is for up to 20 pieces in total. For a bigger order, please contact us.",
    );
    assert.equal((await both(10, 10)).status, 201);
    await cancelNewest();

    // Counted across their open orders
    assert.equal((await order(customer, cake.id, 15)).status, 201);
    const sixMore = await order(customer, tart.id, 6);
    assert.equal(sixMore.status, 409);
    assert.equal(
      sixMore.body.message,
      "You have 15 pieces in open cash on delivery orders, so you can order up to 5 more. For a bigger order, please contact us.",
    );
    await cancelNewest();
    assert.equal((await order(customer, tart.id, 20)).status, 201);
    const noneLeft = await order(customer, cake.id);
    assert.equal(noneLeft.status, 409);
    assert.equal(
      noneLeft.body.message,
      "You have 20 pieces in open cash on delivery orders. You can order again once an order is delivered or cancelled.",
    );
    assert.equal((await findProduct(cake.id))?.stock, 100);
    assert.equal((await findProduct(tart.id))?.stock, 80);
  });
});
