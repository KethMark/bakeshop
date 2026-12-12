// The daily bake plan's numbers, and how Sugar's notes are kept. The notes
// need Claude, which tests never call (no ANTHROPIC_API_KEY), so the plan is
// checked with no notes and with notes already saved for the day.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import pg from "pg";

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

delete process.env["ANTHROPIC_API_KEY"];
const { bakePlanItems, getBakePlan } = await import(
  "../src/services/bake-plan.service.js"
);

const sql = new pg.Pool({ connectionString: testDatabaseUrl, max: 1 });

// Places an order through the API, then moves it back in time
async function placeOrder(
  cookie: string,
  productId: number,
  quantity: number,
  daysAgo = 0,
) {
  const { status, body } = await request("/orders", {
    method: "POST",
    cookie,
    body: {
      items: [{ productId, quantity }],
      addressId: await addAddress(cookie),
      paymentMethod: "cod",
    },
  });
  if (status !== 201) throw new Error(`Could not place the order: ${status}`);
  await sql.query(
    `UPDATE "CustomerOrder" SET "createdAt" = now() - make_interval(days => $2)
     WHERE "orderId" = $1`,
    [body.orderId, daysAgo],
  );
  return body.orderId as string;
}

async function setStock(productId: number, stock: number) {
  await db.orm.public.Product.where({ id: productId }).update({ stock });
}

const shopDay = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });

describe("bakePlanItems", () => {
  test("expects the average sold on this weekday and bakes what stock won't cover", async () => {
    const cookie = await signIn();
    const tart = await addProduct({ name: "Egg Tart", price: "60", stock: 200 });
    // The last 3 same weekdays, since its first sale 3 weeks ago: 60 / 3 = 20
    await placeOrder(cookie, tart.id, 10, 7);
    await placeOrder(cookie, tart.id, 20, 14);
    await placeOrder(cookie, tart.id, 30, 21);
    // 5 already ordered today, so 15 more are expected
    await placeOrder(cookie, tart.id, 5);
    await setStock(tart.id, 4);

    const [item] = await bakePlanItems();

    assert.equal(item?.name, "Egg Tart");
    assert.equal(item?.expected, 20);
    assert.equal(item?.soldToday, 5);
    assert.equal(item?.stock, 4);
    assert.equal(item?.bake, 11);
    assert.equal(item?.soldLastWeek, 10);
  });

  test("bakes nothing when stock already covers the day", async () => {
    const cookie = await signIn();
    const cake = await addProduct({ name: "Ube Cake", price: "450", stock: 50 });
    await placeOrder(cookie, cake.id, 6, 7);

    const [item] = await bakePlanItems();

    assert.equal(item?.expected, 6);
    assert.equal(item?.bake, 0);
  });

  test("leaves out other weekdays, cancelled orders and products nobody buys today", async () => {
    const cookie = await signIn();
    const cake = await addProduct({ name: "Ube Cake", price: "450", stock: 100 });
    await addProduct({ name: "Pandan Cake", price: "520", stock: 100 });
    await placeOrder(cookie, cake.id, 4, 7);
    await placeOrder(cookie, cake.id, 9, 3);
    const cancelled = await placeOrder(cookie, cake.id, 8, 14);
    await db.orm.public.CustomerOrder.where({ orderId: cancelled }).update({
      status: "Cancelled",
    });

    const items = await bakePlanItems();

    assert.deepEqual(
      items.map((item) => [item.name, item.expected]),
      [["Ube Cake", 4]],
    );
  });
});

describe("getBakePlan", () => {
  test("still shows the numbers when Sugar can't write notes", async () => {
    const cookie = await signIn();
    const cake = await addProduct({ name: "Ube Cake", price: "450", stock: 100 });
    await placeOrder(cookie, cake.id, 3, 7);

    const plan = await getBakePlan();

    assert.equal(plan.day, shopDay());
    assert.equal(plan.items.length, 1);
    assert.equal(plan.notes, null);
    assert.equal(await db.orm.public.BakePlanNote.where({ day: shopDay() }).first(), null);
  });

  test("reuses the notes already written today", async () => {
    const cookie = await signIn();
    const cake = await addProduct({ name: "Ube Cake", price: "450", stock: 100 });
    await placeOrder(cookie, cake.id, 3, 7);
    const notes = {
      summary: "A usual Saturday.",
      items: [{ productId: cake.id, why: "Sells 3 on Saturdays.", flag: null }],
      tip: null,
    };
    await db.orm.public.BakePlanNote.create({
      day: shopDay(),
      notes: JSON.stringify(notes),
    });

    const plan = await getBakePlan();

    assert.deepEqual(plan.notes, notes);
    assert.ok(plan.writtenAt);
  });
});

describe("GET /admin/bake-plan", () => {
  test("is for admins only", async () => {
    assert.equal((await request("/admin/bake-plan")).status, 401);
    assert.equal(
      (await request("/admin/bake-plan", { cookie: await signIn() })).status,
      403,
    );
  });
});

process.on("beforeExit", () => void sql.end());
