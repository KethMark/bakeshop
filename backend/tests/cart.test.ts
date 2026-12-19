import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { addProduct, request, signIn, startApi } from "./helpers.js";

startApi();

function addToCart(cookie: string, body: unknown) {
  return request("/cart/items", { method: "POST", cookie, body });
}

describe("GET /cart", () => {
  test("needs a signed-in customer", async () => {
    const { status, body } = await request("/cart");

    assert.equal(status, 401);
    assert.deepEqual(body, { message: "Please sign in." });
  });

  test("is empty for a new customer", async () => {
    const { status, body } = await request("/cart", { cookie: await signIn() });

    assert.equal(status, 200);
    assert.deepEqual(body, []);
  });

  test("lists items with the product, a number price and a signed image link", async () => {
    const cookie = await signIn();
    const cake = await addProduct({ name: "Ube Cake", price: "450.50", stock: 5 });
    await addToCart(cookie, { productId: cake.id, quantity: 2 });

    const { status, body } = await request("/cart", { cookie });

    assert.equal(status, 200);
    assert.equal(body.length, 1);
    assert.equal(body[0].quantity, 2);
    assert.equal(body[0].selected, false);
    assert.equal(body[0].product.id, cake.id);
    assert.equal(body[0].product.name, "Ube Cake");
    assert.equal(body[0].product.price, 450.5);
    assert.match(body[0].product.image, /^http:\/\/127\.0\.0\.1:9000\/image\/products\/test\.webp\?.*X-Amz-Signature=/);
  });

  test("only shows the signed-in customer's own items", async () => {
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    await addToCart(await signIn("Someone Else"), { productId: cake.id });

    const { body } = await request("/cart", { cookie: await signIn() });

    assert.deepEqual(body, []);
  });
});

describe("POST /cart/items", () => {
  test("adds one by default", async () => {
    const cookie = await signIn();
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });

    const { status, body } = await addToCart(cookie, { productId: cake.id });

    assert.equal(status, 200);
    assert.deepEqual(body, { productId: cake.id, quantity: 1 });
  });

  test("adds to the quantity already in the cart", async () => {
    const cookie = await signIn();
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    await addToCart(cookie, { productId: cake.id, quantity: 2 });

    const { body } = await addToCart(cookie, { productId: cake.id, quantity: 3 });

    assert.deepEqual(body, { productId: cake.id, quantity: 5 });
  });

  test("won't go over the stock, counting what is already in the cart", async () => {
    const cookie = await signIn();
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 3 });
    await addToCart(cookie, { productId: cake.id, quantity: 2 });

    const { status, body } = await addToCart(cookie, { productId: cake.id, quantity: 2 });

    assert.equal(status, 409);
    assert.deepEqual(body, { message: "There isn't enough stock to add that many." });
    const cart = await request("/cart", { cookie });
    assert.equal(cart.body[0].quantity, 2);
  });

  test("says when a product is sold out", async () => {
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 0 });

    const { status, body } = await addToCart(await signIn(), { productId: cake.id });

    assert.equal(status, 409);
    assert.deepEqual(body, { message: "This product is sold out." });
  });

  test("404s for a product that doesn't exist", async () => {
    const { status, body } = await addToCart(await signIn(), { productId: 999 });

    assert.equal(status, 404);
    assert.deepEqual(body, { message: "Product not found." });
  });

  for (const [what, body] of [
    ["no product", {}],
    ["a zero quantity", { productId: 1, quantity: 0 }],
    ["a fractional quantity", { productId: 1, quantity: 1.5 }],
    ["an unknown field", { productId: 1, selected: true }],
  ] as const) {
    test(`rejects ${what}`, async () => {
      const response = await addToCart(await signIn(), body);

      assert.equal(response.status, 422);
      assert.deepEqual(response.body, { message: "Send a valid productId and quantity." });
    });
  }

  test("needs a signed-in customer", async () => {
    const { status } = await addToCart("", { productId: 1 });

    assert.equal(status, 401);
  });
});

describe("PATCH /cart/items/:productId", () => {
  async function cartWithCake(stock = 5) {
    const cookie = await signIn();
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock });
    await addToCart(cookie, { productId: cake.id });
    return { cookie, path: `/cart/items/${cake.id}`, productId: cake.id };
  }

  test("changes the quantity and selection", async () => {
    const { cookie, path, productId } = await cartWithCake();

    const { status, body } = await request(path, {
      method: "PATCH",
      cookie,
      body: { quantity: 4, selected: true },
    });

    assert.equal(status, 200);
    assert.deepEqual(body, { productId, quantity: 4, selected: true });
  });

  test("won't set a quantity over the stock", async () => {
    const { cookie, path } = await cartWithCake(3);

    const { status, body } = await request(path, { method: "PATCH", cookie, body: { quantity: 4 } });

    assert.equal(status, 409);
    assert.deepEqual(body, { message: "Not enough stock for that quantity." });
  });

  test("needs a quantity or selected value", async () => {
    const { cookie, path } = await cartWithCake();

    const { status } = await request(path, { method: "PATCH", cookie, body: {} });

    assert.equal(status, 422);
  });

  test("rejects a zero quantity", async () => {
    const { cookie, path } = await cartWithCake();

    const { status } = await request(path, { method: "PATCH", cookie, body: { quantity: 0 } });

    assert.equal(status, 422);
  });

  test("404s for a product that isn't in the cart", async () => {
    const { path } = await cartWithCake();

    const { status, body } = await request(path, {
      method: "PATCH",
      cookie: await signIn("Someone Else"),
      body: { selected: true },
    });

    assert.equal(status, 404);
    assert.deepEqual(body, { message: "Item not found in your cart." });
  });

  test("400s for an invalid product id", async () => {
    const { cookie } = await cartWithCake();

    const { status } = await request("/cart/items/abc", { method: "PATCH", cookie, body: { selected: true } });

    assert.equal(status, 400);
  });
});

describe("DELETE /cart/items/:productId", () => {
  test("removes the item", async () => {
    const cookie = await signIn();
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    await addToCart(cookie, { productId: cake.id });

    const removed = await request(`/cart/items/${cake.id}`, { method: "DELETE", cookie });
    const again = await request(`/cart/items/${cake.id}`, { method: "DELETE", cookie });

    assert.equal(removed.status, 204);
    assert.equal(again.status, 404);
    assert.deepEqual((await request("/cart", { cookie })).body, []);
  });

  test("can't remove another customer's item", async () => {
    const owner = await signIn();
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    await addToCart(owner, { productId: cake.id });

    const { status } = await request(`/cart/items/${cake.id}`, {
      method: "DELETE",
      cookie: await signIn("Someone Else"),
    });

    assert.equal(status, 404);
    assert.equal((await request("/cart", { cookie: owner })).body.length, 1);
  });
});

describe("Message on the cake", () => {
  test("keeps the message, and adding again without one leaves it", async () => {
    const cookie = await signIn();
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    await addToCart(cookie, { productId: cake.id, message: "  Happy birthday, Ana " });
    await addToCart(cookie, { productId: cake.id });

    const { body } = await request("/cart", { cookie });

    assert.equal(body[0].quantity, 2);
    assert.equal(body[0].message, "Happy birthday, Ana");
    assert.equal(body[0].product.takesMessage, true);
  });

  test("an empty message clears it", async () => {
    const cookie = await signIn();
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    await addToCart(cookie, { productId: cake.id, message: "Happy birthday" });
    await addToCart(cookie, { productId: cake.id, message: "" });

    const { body } = await request("/cart", { cookie });

    assert.equal(body[0].message, null);
  });

  test("drops the message on a treat that doesn't take one", async () => {
    const cookie = await signIn();
    const tart = await addProduct({ name: "Egg Tart", price: "60.00", stock: 5, category: "Tarts" });
    await addToCart(cookie, { productId: tart.id, message: "Happy birthday" });

    const { body } = await request("/cart", { cookie });

    assert.equal(body[0].message, null);
    assert.equal(body[0].product.takesMessage, false);
  });

  test("follows the product's own switch over its category", async () => {
    const cookie = await signIn();
    const logCake = await addProduct({ name: "Christmas Log Cake", price: "900.00", stock: 5, category: "Seasonal", takesMessage: true });
    const plainCake = await addProduct({ name: "Plain Cake", price: "400.00", stock: 5, takesMessage: false });
    await addToCart(cookie, { productId: logCake.id, message: "Merry Christmas" });
    await addToCart(cookie, { productId: plainCake.id, message: "Hi" });

    const { body } = await request("/cart", { cookie });

    assert.deepEqual(
      body.map(({ message }: { message: string | null }) => message),
      ["Merry Christmas", null],
    );
  });

  test("refuses a message over 40 characters", async () => {
    const cake = await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });

    const { status } = await addToCart(await signIn(), {
      productId: cake.id,
      message: "x".repeat(41),
    });

    assert.equal(status, 422);
  });
});
