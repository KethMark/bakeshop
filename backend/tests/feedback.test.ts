// The feedback pop-up: guests and signed-in shoppers send a rating with a
// comment, and admins read them on the Feedback page
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import pg from "pg";

import { request, signIn, startApi, testDatabaseUrl } from "./helpers.js";

startApi();

const sql = new pg.Pool({ connectionString: testDatabaseUrl, max: 1 });

async function adminCookie() {
  const cookie = await signIn("Shop Admin");
  await sql.query(
    `UPDATE "user" SET "role" = 'ADMIN' WHERE "name" = 'Shop Admin'`,
  );
  return cookie;
}

describe("feedback", () => {
  test("a guest's feedback is saved without an account", async () => {
    const sent = await request("/feedback", {
      method: "POST",
      body: { rating: 5, comment: "  Easy to order!  " },
    });
    assert.equal(sent.status, 201);

    const list = await request("/admin/feedback", {
      cookie: await adminCookie(),
    });
    assert.equal(list.status, 200);
    assert.equal(list.body.length, 1);
    assert.equal(list.body[0].rating, 5);
    assert.equal(list.body[0].comment, "Easy to order!");
    assert.equal(list.body[0].customer, null);
  });

  test("a signed-in shopper's feedback shows who sent it, newest first", async () => {
    await request("/feedback", {
      method: "POST",
      body: { rating: 3, comment: "First one" },
    });
    await request("/feedback", {
      method: "POST",
      cookie: await signIn("Ana Cruz"),
      body: { rating: 4, comment: "More delivery slots please" },
    });

    const list = await request("/admin/feedback", {
      cookie: await adminCookie(),
    });
    assert.deepEqual(
      list.body.map((item: { comment: string }) => item.comment),
      ["More delivery slots please", "First one"],
    );
    assert.equal(list.body[0].customer.name, "Ana Cruz");
  });

  test("the rating and comment are required", async () => {
    for (const body of [
      { rating: 0, comment: "Nice shop" },
      { rating: 6, comment: "Nice shop" },
      { rating: 4.5, comment: "Nice shop" },
      { rating: 4, comment: "  " },
      { rating: 4 },
      { rating: 4, comment: "x".repeat(1001) },
    ]) {
      const sent = await request("/feedback", { method: "POST", body });
      assert.equal(sent.status, 422, JSON.stringify(body));
    }
  });

  test("a guest can send 3 feedbacks a day, then is turned away", async () => {
    for (let sent = 1; sent <= 3; sent++) {
      const ok = await request("/feedback", {
        method: "POST",
        body: { rating: 4, comment: `Feedback ${sent}` },
      });
      assert.equal(ok.status, 201);
    }

    const blocked = await request("/feedback", {
      method: "POST",
      body: { rating: 4, comment: "Feedback 4" },
    });
    assert.equal(blocked.status, 429);

    // A signed-in shopper is counted on their own account
    const shopper = await request("/feedback", {
      method: "POST",
      cookie: await signIn("Ana Cruz"),
      body: { rating: 5, comment: "Still works" },
    });
    assert.equal(shopper.status, 201);
  });

  test("only admins can read feedback", async () => {
    assert.equal((await request("/admin/feedback")).status, 401);
    const customer = await request("/admin/feedback", {
      cookie: await signIn(),
    });
    assert.equal(customer.status, 403);
  });
});
