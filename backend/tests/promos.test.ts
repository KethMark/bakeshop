// Promos: admins add slides to the home page banner, and the shop gets the
// ones showing today
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import pg from "pg";

import {
  addProduct,
  request,
  signIn,
  startApi,
  testDatabaseUrl,
} from "./helpers.js";

startApi();

const sql = new pg.Pool({
  connectionString: testDatabaseUrl,
  max: 1,
  allowExitOnIdle: true,
});

async function adminCookie() {
  const cookie = await signIn("Shop Admin");
  await sql.query(
    `UPDATE "user" SET "role" = 'ADMIN' WHERE "name" = 'Shop Admin'`,
  );
  return cookie;
}

// A shop day some days from today
function day(offset: number) {
  return new Date(Date.now() + offset * 24 * 60 * 60 * 1000).toLocaleDateString(
    "en-CA",
    { timeZone: "Asia/Manila" },
  );
}

function promo(productId: number, changes: object = {}) {
  return {
    productId,
    category: null,
    label: "New Year special",
    headline: "Ring in 2027 with gold",
    highlight: "with gold",
    text: "Chocolate cake with gold leaf.",
    buttonText: "Order yours",
    startsOn: day(0),
    endsOn: day(3),
    ...changes,
  };
}

const goldCake = { name: "New Year Gold Cake", price: "2000.00", stock: 5 };

describe("promos", () => {
  test("the shop gets only promos showing today", async () => {
    const cookie = await adminCookie();
    const { id } = await addProduct(goldCake);
    const add = (changes: object) =>
      request("/admin/promos", {
        method: "POST",
        cookie,
        body: promo(id, changes),
      });

    // Its last day is today, so it still shows
    assert.equal((await add({ label: "Today", endsOn: day(0) })).status, 201);
    await add({ label: "No end", endsOn: null });
    await add({ label: "Later", startsOn: day(2) });
    await add({ label: "Past", startsOn: day(-5), endsOn: day(-1) });

    const shop = await request("/promos");
    assert.equal(shop.status, 200);
    assert.deepEqual(
      shop.body.map((item: { label: string }) => item.label),
      ["No end", "Today"],
    );

    const list = await request("/admin/promos", { cookie });
    assert.deepEqual(
      list.body.map((item: { status: string }) => item.status),
      ["Ended", "Scheduled", "Showing now", "Showing now"],
    );
  });

  test("a promo can be edited, turned off and deleted", async () => {
    const cookie = await adminCookie();
    const { id: productId } = await addProduct(goldCake);
    const { body: saved } = await request("/admin/promos", {
      method: "POST",
      cookie,
      body: promo(productId),
    });

    const edited = await request(`/admin/promos/${saved.id}`, {
      method: "PUT",
      cookie,
      body: promo(productId, { label: "Last call" }),
    });
    assert.equal(edited.status, 200);
    assert.equal((await request("/promos")).body[0].label, "Last call");

    const off = await request(`/admin/promos/${saved.id}/active`, {
      method: "PATCH",
      cookie,
      body: { active: false },
    });
    assert.equal(off.status, 200);
    assert.deepEqual((await request("/promos")).body, []);
    const [listed] = (await request("/admin/promos", { cookie })).body;
    assert.equal(listed.status, "Off");

    const path = `/admin/promos/${saved.id}`;
    assert.equal(
      (await request(path, { method: "DELETE", cookie })).status,
      204,
    );
    assert.equal(
      (await request(path, { method: "DELETE", cookie })).status,
      404,
    );
  });

  test("a category promo uses a photo from that category", async () => {
    const cookie = await adminCookie();
    const { id } = await addProduct({ ...goldCake, category: "Seasonal" });
    const send = (category: string) =>
      request("/admin/promos", {
        method: "POST",
        cookie,
        body: promo(id, { category }),
      });

    assert.equal((await send("Seasonal")).status, 201);
    const wrong = await send("Tarts");
    assert.equal(wrong.status, 422);
    assert.equal(wrong.body.field, "productId");
  });

  test("the fields are checked", async () => {
    const cookie = await adminCookie();
    const { id } = await addProduct(goldCake);

    for (const [field, changes] of [
      ["headline", { headline: " ", highlight: "" }],
      ["highlight", { highlight: "silver" }],
      ["endsOn", { endsOn: day(-1) }],
      ["startsOn", { startsOn: "soon" }],
      ["label", { label: "x".repeat(25) }],
      ["productId", { productId: 9999 }],
    ] as const) {
      const sent = await request("/admin/promos", {
        method: "POST",
        cookie,
        body: promo(id, changes),
      });
      assert.equal(sent.status, 422, field);
      assert.equal(sent.body.field ?? sent.body.errors[0].field, field);
    }
  });

  test("deleting a product deletes its promos", async () => {
    const cookie = await adminCookie();
    const { id } = await addProduct(goldCake);
    await request("/admin/promos", {
      method: "POST",
      cookie,
      body: promo(id),
    });

    await sql.query(`DELETE FROM "Product" WHERE "id" = $1`, [id]);
    assert.deepEqual((await request("/promos")).body, []);
  });

  test("only admins can manage promos", async () => {
    assert.equal((await request("/admin/promos")).status, 401);
    const customer = await request("/admin/promos", {
      method: "POST",
      cookie: await signIn(),
      body: promo(1),
    });
    assert.equal(customer.status, 403);
  });
});
