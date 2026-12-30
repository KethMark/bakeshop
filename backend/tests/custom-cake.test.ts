// Custom cake requests: the customer sends one, the shop replies with a
// price, and accepting it places a normal cash on delivery order. Photos
// aren't uploaded here (tests can't reach storage), so requests are sent
// without one, the way Sugar does when the customer describes the cake.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { ToolSet } from "ai";
import pg from "pg";
import type { ZodType } from "zod";

import {
  addAddress,
  addProduct,
  db,
  request,
  signIn,
  startApi,
  testDatabaseUrl,
} from "./helpers.js";

startApi();

// Sugar's tools sign image links locally, like the API does
Object.assign(process.env, {
  AWS_ENDPOINT_URL_S3: "http://127.0.0.1:9000",
  AWS_REGION: "us-east-1",
  AWS_ACCESS_KEY_ID: "test",
  AWS_SECRET_ACCESS_KEY: "test",
});
const { customerTools } = await import("../src/services/sugar-tools.js");

const sql = new pg.Pool({ connectionString: testDatabaseUrl, max: 1 });

const DAY_MS = 24 * 60 * 60 * 1000;
const inDays = (days: number) =>
  new Date(Date.now() + days * DAY_MS).toISOString();

const cake = {
  size: "8",
  flavor: "Ube chiffon",
  frosting: "Buttercream",
  decorations: ["Gold drip", "Buttercream roses"],
  message: "Happy 7th, Mia!",
  needBy: inDays(5),
  notes: null,
};

function sendRequest(cookie: string, body: unknown) {
  return request("/custom-cakes", { method: "POST", cookie, body });
}

async function adminCookie() {
  const cookie = await signIn("Shop Admin");
  await sql.query(
    `UPDATE "user" SET "role" = 'ADMIN' WHERE "name" = 'Shop Admin'`,
  );
  return cookie;
}

async function userIdOf(cookie: string) {
  const token = decodeURIComponent(cookie.split("=")[1]!).split(".")[0]!;
  const session = await db.orm.public.Session.where({ token }).first();
  return session!.userId;
}

// Runs one tool with its input checked the way the agent checks it
async function run(tools: ToolSet, name: string, input: unknown) {
  const tool = tools[name]!;
  const parsed = await (tool.inputSchema as ZodType).parseAsync(input);
  return (await tool.execute!(
    parsed as never,
    {
      toolCallId: "test",
      messages: [],
    } as never,
  )) as any;
}

// A customer's sent request with a price from the shop
async function pricedRequest(price = 1650) {
  const cookie = await signIn();
  const addressId = await addAddress(cookie);
  const sent = await sendRequest(cookie, cake);
  assert.equal(sent.status, 201);

  const admin = await adminCookie();
  const priced = await request(`/admin/custom-cakes/${sent.body.code}/price`, {
    method: "POST",
    cookie: admin,
    body: { price, readyAt: inDays(5) },
  });
  assert.equal(priced.status, 204);
  return { cookie, addressId, code: sent.body.code as string, admin };
}

describe("custom cake price list", () => {
  test("is public, with the earliest day after the lead time", async () => {
    const { status, body } = await request("/custom-cakes/options");

    assert.equal(status, 200);
    assert.deepEqual(
      body.sizes.map((size: { id: string }) => size.id),
      ["6", "8", "10", "2tier"],
    );
    assert.equal(body.leadDays, 3);
    assert.ok(body.earliestDay > new Date().toISOString().slice(0, 10));
  });
});

describe("POST /custom-cakes", () => {
  test("needs sign-in", async () => {
    const { status } = await sendRequest("", cake);
    assert.equal(status, 401);
  });

  test("sends a request with the estimate worked out from the price list", async () => {
    const { status, body } = await sendRequest(await signIn(), cake);

    assert.equal(status, 201);
    assert.match(body.code, /^CAKE-\d{4}-[0-9A-F]{6}$/);
    assert.equal(body.status, "New");
    assert.deepEqual(body.decorations, cake.decorations);
    // 8" round ₱1,300, buttercream ₱0, 2 decorations at ₱100 to ₱250
    assert.deepEqual(body.estimate, { low: 1500, high: 1800 });
    assert.equal(body.price, null);
  });

  test("needs a flavor", async () => {
    const { status, body } = await sendRequest(await signIn(), {
      ...cake,
      flavor: null,
    });
    assert.equal(status, 422);
    assert.equal(body.message, "Pick a flavor.");
  });

  test("needs 3 days to make the cake", async () => {
    const { status, body } = await sendRequest(await signIn(), {
      ...cake,
      needBy: inDays(1),
    });
    assert.equal(status, 422);
    assert.match(body.message, /at least 3 days/);
  });

  test("rejects sizes that aren't on the price list", async () => {
    const { status } = await sendRequest(await signIn(), {
      ...cake,
      size: "12",
    });
    assert.equal(status, 422);
  });
});

describe("a customer's requests", () => {
  test("are listed on My Orders and hidden from other customers", async () => {
    const cookie = await signIn();
    const { body: sent } = await sendRequest(cookie, cake);

    const mine = await request("/custom-cakes", { cookie });
    assert.deepEqual(
      mine.body.map((row: { code: string }) => row.code),
      [sent.code],
    );

    const other = await signIn("Juan Dela Cruz");
    assert.equal(
      (await request(`/custom-cakes/${sent.code}`, { cookie: other })).status,
      404,
    );
    assert.equal(
      (
        await request(`/custom-cakes/${sent.code}/cancel`, {
          method: "POST",
          cookie: other,
        })
      ).status,
      404,
    );
    assert.deepEqual(
      (await request("/custom-cakes", { cookie: other })).body,
      [],
    );
  });

  test("can be cancelled before the price is accepted", async () => {
    const cookie = await signIn();
    const { body: sent } = await sendRequest(cookie, cake);

    const { status } = await request(`/custom-cakes/${sent.code}/cancel`, {
      method: "POST",
      cookie,
    });
    assert.equal(status, 204);
    const { body } = await request(`/custom-cakes/${sent.code}`, { cookie });
    assert.equal(body.status, "Cancelled");
  });
});

describe("admin custom cakes", () => {
  test("only admins can see requests or send prices", async () => {
    const cookie = await signIn();
    const { body: sent } = await sendRequest(cookie, cake);

    assert.equal(
      (await request("/admin/custom-cakes", { cookie })).status,
      403,
    );
    assert.equal(
      (
        await request(`/admin/custom-cakes/${sent.code}/price`, {
          method: "POST",
          cookie,
          body: { price: 1, readyAt: inDays(5) },
        })
      ).status,
      403,
    );
  });

  test("lists sent requests with the customer, but not drafts", async () => {
    const cookie = await signIn();
    const { body: sent } = await sendRequest(cookie, cake);
    await run(customerTools(await userIdOf(cookie)), "draftCustomCake", {
      details: cake,
      sugarNotes: "A tall cake.",
    });

    const { status, body } = await request("/admin/custom-cakes", {
      cookie: await adminCookie(),
    });
    assert.equal(status, 200);
    assert.equal(body.length, 1);
    assert.equal(body[0].code, sent.code);
    assert.equal(body[0].customer.name, "Maria Santos");
    assert.equal(body[0].orderCode, null);
  });

  test("sends a price the customer sees", async () => {
    const { cookie, code } = await pricedRequest(1650);

    const { body } = await request(`/custom-cakes/${code}`, { cookie });
    assert.equal(body.status, "Price sent");
    assert.equal(body.price, 1650);
    assert.ok(body.readyAt);
  });

  test("declines with a reason the customer sees", async () => {
    const cookie = await signIn();
    const { body: sent } = await sendRequest(cookie, cake);

    const declined = await request(`/admin/custom-cakes/${sent.code}/decline`, {
      method: "POST",
      cookie: await adminCookie(),
      body: { reason: "We're fully booked that week." },
    });
    assert.equal(declined.status, 204);

    const { body } = await request(`/custom-cakes/${sent.code}`, { cookie });
    assert.equal(body.status, "Declined");
    assert.equal(body.declineReason, "We're fully booked that week.");
  });
});

describe("accepting the price", () => {
  test("places a cash on delivery order for the cake at that price", async () => {
    const { cookie, addressId, code, admin } = await pricedRequest(1650);

    const { status, body } = await request(`/custom-cakes/${code}/accept`, {
      method: "POST",
      cookie,
      body: { addressId },
    });
    assert.equal(status, 201);
    assert.match(body.orderCode, /^ORD-/);

    const orders = await request("/orders/mine", { cookie });
    const [order] = orders.body;
    assert.equal(order.orderId, body.orderCode);
    assert.equal(order.paymentMethod, "cod");
    assert.equal(order.status, "In process");
    assert.equal(order.items.length, 1);
    assert.equal(order.items[0].name, "Custom cake");
    assert.equal(order.items[0].unitPrice, 1650);
    assert.equal(order.items[0].customCake, true);

    const request_ = await request(`/custom-cakes/${code}`, { cookie });
    assert.equal(request_.body.status, "Accepted");
    const listed = await request("/admin/custom-cakes", { cookie: admin });
    assert.equal(listed.body[0].orderCode, body.orderCode);
  });

  test("only goes through once", async () => {
    const { cookie, addressId, code } = await pricedRequest();
    const accept = () =>
      request(`/custom-cakes/${code}/accept`, {
        method: "POST",
        cookie,
        body: { addressId },
      });

    const results = await Promise.all([accept(), accept()]);
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
    assert.equal((await request("/orders/mine", { cookie })).body.length, 1);
  });

  test("needs a price from the shop first", async () => {
    const cookie = await signIn();
    const addressId = await addAddress(cookie);
    const { body: sent } = await sendRequest(cookie, cake);

    const { status } = await request(`/custom-cakes/${sent.code}/accept`, {
      method: "POST",
      cookie,
      body: { addressId },
    });
    assert.equal(status, 409);
  });

  test("the custom cake item can't be found, added to a cart or bought", async () => {
    const { cookie, addressId, code } = await pricedRequest();
    await addProduct({ name: "Ube Cake", price: "450.00", stock: 5 });
    await request(`/custom-cakes/${code}/accept`, {
      method: "POST",
      cookie,
      body: { addressId },
    });
    const hidden = await db.orm.public.Product.where({
      customCake: true,
    }).first();
    assert.ok(hidden);

    const products = await request("/products");
    assert.deepEqual(
      products.body.map((p: { name: string }) => p.name),
      ["Ube Cake"],
    );
    const cart = await request("/cart/items", {
      method: "POST",
      cookie,
      body: { productId: hidden.id, quantity: 1 },
    });
    assert.equal(cart.status, 404);
    const order = await request("/orders", {
      method: "POST",
      cookie,
      body: {
        items: [{ productId: hidden.id, quantity: 1 }],
        addressId,
        paymentMethod: "cod",
      },
    });
    assert.equal(order.status, 409);
  });
});

describe("Sugar: custom cakes", () => {
  test("fills in a draft with a link to the Custom cake page", async () => {
    const cookie = await signIn();
    const tools = customerTools(await userIdOf(cookie));

    const draft = await run(tools, "draftCustomCake", {
      details: { ...cake, flavor: null, needBy: null },
      sugarNotes: "A two-color cake with a gold drip.",
    });
    assert.equal(draft.status, "Draft");
    assert.equal(draft.link, `/custom-cake?draft=${draft.code}`);
    assert.equal(draft.photo, null);
    assert.deepEqual(draft.estimate, { low: 1500, high: 1800 });

    // The page opens it for the same customer
    const opened = await request(`/custom-cakes/${draft.code}`, { cookie });
    assert.equal(opened.body.sugarNotes, "A two-color cake with a gold drip.");
  });

  test("sends the draft once the customer confirms", async () => {
    const cookie = await signIn();
    const tools = customerTools(await userIdOf(cookie));
    const draft = await run(tools, "draftCustomCake", {
      details: cake,
      sugarNotes: "",
    });

    const sent = await run(tools, "sendCustomCakeRequest", {
      code: draft.code,
      details: cake,
    });
    assert.equal(sent.code, draft.code);
    const { body } = await request(`/custom-cakes/${draft.code}`, { cookie });
    assert.equal(body.status, "New");

    const again = await run(tools, "sendCustomCakeRequest", {
      code: draft.code,
      details: cake,
    });
    assert.equal(again.error, "This request was already sent.");
  });

  test("can't send another customer's draft", async () => {
    const owner = customerTools(await userIdOf(await signIn()));
    const draft = await run(owner, "draftCustomCake", {
      details: cake,
      sugarNotes: "",
    });

    const other = customerTools(await userIdOf(await signIn("Juan Dela Cruz")));
    const result = await run(other, "sendCustomCakeRequest", {
      code: draft.code,
      details: cake,
    });
    assert.equal(result.error, "Custom cake request not found.");
  });

  test("asks a signed-out customer to sign in", async () => {
    const result = await run(customerTools(null), "draftCustomCake", {
      details: cake,
      sugarNotes: "",
    });
    assert.deepEqual(result, { signedIn: false });
  });
});

describe("POST /custom-cakes/photo", () => {
  const sendPhoto = (cookie: string) => {
    const form = new FormData();
    // Not a real photo, so it's turned down before storage or Claude is used
    form.append("image", new Blob(["not a photo"], { type: "image/png" }), "cake.png");
    return request("/custom-cakes/photo", { method: "POST", cookie, body: form });
  };

  test("reads 10 photos per account a day", async () => {
    const cookie = await signIn();
    for (let sent = 1; sent <= 10; sent++) {
      assert.equal((await sendPhoto(cookie)).status, 422);
    }

    const blocked = await sendPhoto(cookie);
    assert.equal(blocked.status, 429);
    assert.match(blocked.body.message, /enough photos for today/);

    assert.equal((await sendPhoto(await signIn("Someone Else"))).status, 422);
  });
});

describe("sending requests", () => {
  test("an account can send 5 a day, from the page and Sugar together", async () => {
    const cookie = await signIn();
    const sugar = customerTools(await userIdOf(cookie));
    for (let n = 1; n <= 4; n++) {
      assert.equal((await sendRequest(cookie, cake)).status, 201);
    }
    // One that can't be sent isn't counted
    assert.equal((await sendRequest(cookie, { ...cake, flavor: null })).status, 422);
    const fifth = await run(sugar, "sendCustomCakeRequest", {
      code: null,
      details: cake,
    });
    assert.ok(fifth.code);

    const message =
      "You've sent a lot of cake requests today. Please try again tomorrow, or email us.";
    const sixth = await sendRequest(cookie, cake);
    assert.equal(sixth.status, 429);
    assert.equal(sixth.body.message, message);
    assert.deepEqual(
      await run(sugar, "sendCustomCakeRequest", { code: null, details: cake }),
      { signedIn: true, error: message },
    );

    assert.equal(
      (await sendRequest(await signIn("Someone Else"), cake)).status,
      201,
    );
  });
});

describe("cash on delivery limits", () => {
  test("don't count custom cakes the shop agreed to", async () => {
    const { cookie, addressId, code } = await pricedRequest();
    const accepted = await request(`/custom-cakes/${code}/accept`, {
      method: "POST",
      cookie,
      body: { addressId },
    });
    assert.equal(accepted.status, 201);

    const tart = await addProduct({ name: "Egg Tart", price: "40.00", stock: 50 });
    const order = async (quantity: number) => {
      const { status } = await request("/orders", {
        method: "POST",
        cookie,
        body: {
          items: [{ productId: tart.id, quantity }],
          addressId,
          paymentMethod: "cod",
        },
      });
      return status;
    };
    // 3 orders and 20 pieces, besides the cake
    for (const quantity of [1, 1, 18]) {
      assert.equal(await order(quantity), 201);
    }
    assert.equal(await order(1), 409);
  });
});
