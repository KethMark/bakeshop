import assert from "node:assert/strict";
import { describe, test } from "node:test";
import pg from "pg";

import { request, signIn, startApi, testDatabaseUrl } from "./helpers.js";

const { checkSugarLimit, clearOldSugarUsage, SUGAR_LIMITS } = await import(
  "../src/services/sugar-rate-limit.service.js"
);

startApi();

const sql = new pg.Pool({ connectionString: testDatabaseUrl, max: 1 });

const max = (caller: "guest" | "customer" | "admin", window: string) =>
  SUGAR_LIMITS[caller].find(([w]) => w.name === window)![1];

// Sets a window's count as if that many messages were already sent
async function setUsage(key: string, count: number, startedSecondsAgo = 0) {
  await sql.query(
    `INSERT INTO "SugarUsage" ("key", "windowStart", "count")
     VALUES ($1, now() - make_interval(secs => $3), $2)
     ON CONFLICT ("key") DO UPDATE SET "count" = $2, "windowStart" = EXCLUDED."windowStart"`,
    [key, count, startedSecondsAgo],
  );
}

async function usage(key: string) {
  const { rows } = await sql.query(
    `SELECT "count" FROM "SugarUsage" WHERE "key" = $1`,
    [key],
  );
  return rows[0]?.count as number | undefined;
}

describe("checkSugarLimit", () => {
  test("counts each message in every window", async () => {
    await checkSugarLimit("user:a", "customer");
    const result = await checkSugarLimit("user:a", "customer");

    assert.deepEqual(result, { allowed: true });
    assert.equal(await usage("user:a:minute"), 2);
    assert.equal(await usage("user:a:day"), 2);
  });

  test("blocks once the per-minute limit is used up", async () => {
    const limit = max("customer", "minute");
    for (let i = 0; i < limit; i++) {
      assert.equal((await checkSugarLimit("user:b", "customer")).allowed, true);
    }

    const result = await checkSugarLimit("user:b", "customer");
    assert.equal(result.allowed, false);
    assert.ok(!result.allowed && result.window === "minute");
    assert.ok(!result.allowed && result.retryAfter > 0 && result.retryAfter <= 60);
  });

  test("doesn't count a message the minute limit blocked toward the day", async () => {
    await setUsage("user:g:minute", max("customer", "minute"));
    await setUsage("user:g:day", 3);

    const result = await checkSugarLimit("user:g", "customer");
    assert.ok(!result.allowed && result.window === "minute");
    assert.equal(await usage("user:g:day"), 3);
  });

  test("says so when the daily limit is used up too", async () => {
    await setUsage("user:h:minute", max("customer", "minute"));
    await setUsage("user:h:day", max("customer", "day"));

    const result = await checkSugarLimit("user:h", "customer");
    assert.ok(!result.allowed && result.window === "day");
    assert.ok(!result.allowed && result.retryAfter > 60 * 60);
    assert.equal(await usage("user:h:day"), max("customer", "day"));
  });

  test("ignores a daily limit from a day that has ended", async () => {
    await setUsage("user:i:minute", max("customer", "minute"));
    await setUsage("user:i:day", max("customer", "day"), 25 * 60 * 60);

    const result = await checkSugarLimit("user:i", "customer");
    assert.ok(!result.allowed && result.window === "minute");
  });

  test("starts a window again once it has ended", async () => {
    await setUsage("user:c:minute", 999, 61);

    assert.deepEqual(await checkSugarLimit("user:c", "customer"), {
      allowed: true,
    });
    assert.equal(await usage("user:c:minute"), 1);
  });

  test("blocks for the rest of the day once the daily limit is used up", async () => {
    await setUsage("user:d:day", max("customer", "day"));

    const result = await checkSugarLimit("user:d", "customer");
    assert.ok(!result.allowed && result.window === "day");
    assert.ok(!result.allowed && result.retryAfter > 60 * 60);
  });

  test("keeps each caller's count separate", async () => {
    await setUsage("user:e:minute", 999);

    assert.equal((await checkSugarLimit("user:e", "customer")).allowed, false);
    assert.equal((await checkSugarLimit("user:f", "customer")).allowed, true);
  });

  test("gives admins a higher limit than guests", () => {
    assert.ok(max("admin", "minute") > max("guest", "minute"));
    assert.ok(max("admin", "day") > max("guest", "day"));
  });

  test("clears rows for windows that ended long ago", async () => {
    await setUsage("user:old:day", 3, 3 * 24 * 60 * 60);
    await setUsage("user:new:day", 3);

    await clearOldSugarUsage();

    assert.equal(await usage("user:old:day"), undefined);
    assert.equal(await usage("user:new:day"), 3);
  });
});

describe("POST /sugar rate limit", () => {
  test("answers 429 with a message for a guest over the limit", async () => {
    // The API sees the test's own requests as coming from 127.0.0.1
    await setUsage("ip:127.0.0.1:minute", max("guest", "minute"));
    await setUsage("ip:::ffff:127.0.0.1:minute", max("guest", "minute"));

    const { status, body } = await request("/sugar", {
      method: "POST",
      body: { messages: [] },
    });

    assert.equal(status, 429);
    assert.match(body.message, /wait a minute/);
    assert.ok(body.retryAfter > 0);
  });

  test("counts a signed-in customer by account, not by IP", async () => {
    const cookie = await signIn();
    const { rows } = await sql.query(`SELECT "id" FROM "user" LIMIT 1`);
    await setUsage(`user:${rows[0].id}:day`, max("customer", "day"));

    const { status, body } = await request("/sugar", {
      method: "POST",
      cookie,
      body: { messages: [] },
    });

    assert.equal(status, 429);
    assert.match(body.message, /come back tomorrow/);
    assert.equal(await usage("ip:127.0.0.1:minute"), undefined);
  });

  test("tells a guest over the daily limit to sign in", async () => {
    await setUsage("ip:127.0.0.1:day", max("guest", "day"));
    await setUsage("ip:::ffff:127.0.0.1:day", max("guest", "day"));

    const { status, body } = await request("/sugar", {
      method: "POST",
      body: { messages: [] },
    });

    assert.equal(status, 429);
    assert.match(body.message, /Sign in/);
  });
});

describe("POST /products/ai-search", () => {
  test("counts toward the same Sugar limit as the chat", async () => {
    await setUsage("ip:127.0.0.1:minute", max("guest", "minute"));
    await setUsage("ip:::ffff:127.0.0.1:minute", max("guest", "minute"));

    const { status, body } = await request("/products/ai-search", {
      method: "POST",
      body: { query: "chocolate cake for 10" },
    });

    assert.equal(status, 429);
    assert.match(body.message, /wait a minute/);
  });

  test("asks for a search when the query is empty", async () => {
    const cookie = await signIn();
    const { status, body } = await request("/products/ai-search", {
      method: "POST",
      cookie,
      body: { query: "   " },
    });

    assert.equal(status, 422);
    assert.match(body.message, /Type what/);
  });
});

process.on("beforeExit", () => void sql.end());
