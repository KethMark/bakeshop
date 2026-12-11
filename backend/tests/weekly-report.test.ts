// The weekly report's numbers, how Sugar's report is kept, and marking plan
// steps done. The report needs Claude, which tests never call (no
// ANTHROPIC_API_KEY), so it's checked with no report and with reports already
// saved.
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
const { getWeeklyReport, latestWeek } =
  await import("../src/services/weekly-report.service.js");

const sql = new pg.Pool({ connectionString: testDatabaseUrl, max: 1 });

function addDays(day: string, days: number) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// Places an order through the API, then moves it to noon on a shop day
async function placeOrder(
  cookie: string,
  productId: number,
  quantity: number,
  day: string,
  status?: "Done" | "Cancelled",
) {
  const { status: code, body } = await request("/orders", {
    method: "POST",
    cookie,
    body: {
      items: [{ productId, quantity }],
      addressId: await addAddress(cookie),
      paymentMethod: "cod",
    },
  });
  if (code !== 201) throw new Error(`Could not place the order: ${code}`);
  await sql.query(
    `UPDATE "CustomerOrder"
     SET "createdAt" = ($2::date + time '12:00') AT TIME ZONE 'Asia/Manila',
       "status" = coalesce($3, "status")
     WHERE "orderId" = $1`,
    [body.orderId, day, status ?? null],
  );
}

async function adminCookie() {
  const cookie = await signIn("Shop Admin");
  await sql.query(
    `UPDATE "user" SET "role" = 'ADMIN' WHERE "name" = 'Shop Admin'`,
  );
  return cookie;
}

function saveReport(week: string, report: object) {
  return db.orm.public.WeeklyReport.create({
    week,
    report: JSON.stringify(report),
  });
}

const emptyReport = { summary: "", reviewThemes: [], plan: [], lastWeek: [] };

describe("getWeeklyReport", () => {
  test("counts the week next to the week before", async () => {
    const cookie = await signIn();
    const week = latestWeek();
    // Shipping is 0 for Tagbilaran, so a delivered order's total is its items
    const tart = await addProduct({
      name: "Egg Tart",
      price: "60",
      stock: 200,
    });
    const cake = await addProduct({
      name: "Ube Cake",
      price: "450",
      stock: 200,
    });
    // Saturday: 2 orders, so it's the busiest day
    await placeOrder(cookie, tart.id, 10, addDays(week, 5), "Done");
    await placeOrder(cookie, cake.id, 1, addDays(week, 5));
    await placeOrder(cookie, tart.id, 5, addDays(week, 1), "Cancelled");
    // The week before
    await placeOrder(cookie, cake.id, 4, addDays(week, -3), "Done");

    const report = await getWeeklyReport();
    const { sales, orders, delivered, cancelled, busiestDay } = report.stats;
    const shipping = (
      await sql.query(
        `SELECT max("shippingFee")::float8 AS fee FROM "CustomerOrder"`,
      )
    ).rows[0].fee;

    assert.equal(report.week, week);
    assert.equal(report.weekEnd, addDays(week, 6));
    assert.equal(report.latest, true);
    assert.deepEqual(sales, {
      current: 600 + shipping,
      previous: 1800 + shipping,
    });
    assert.deepEqual(orders, { current: 2, previous: 1 });
    assert.deepEqual(delivered, { current: 1, previous: 1 });
    assert.deepEqual(cancelled, { current: 1, previous: 0 });
    assert.deepEqual(busiestDay, { weekday: "Saturday", orders: 2 });
    assert.deepEqual(
      report.products.map((p) => [p.name, p.units, p.previousUnits]),
      [
        ["Egg Tart", 10, 0],
        ["Ube Cake", 1, 4],
      ],
    );
  });

  test("still shows the numbers when Sugar can't write the report", async () => {
    const cookie = await signIn();
    const cake = await addProduct({
      name: "Ube Cake",
      price: "450",
      stock: 100,
    });
    await placeOrder(cookie, cake.id, 2, addDays(latestWeek(), 2));

    const report = await getWeeklyReport();

    assert.equal(report.stats.orders.current, 1);
    assert.equal(report.report, null);
    assert.equal(
      await db.orm.public.WeeklyReport.where({ week: latestWeek() }).first(),
      null,
    );
  });

  test("reuses the saved report, and a par level step is done once the par level matches", async () => {
    const cake = await addProduct({
      name: "Ube Cake",
      price: "450",
      stock: 100,
    });
    const week = latestWeek();
    const lastWeek = addDays(week, -7);
    await saveReport(lastWeek, {
      ...emptyReport,
      plan: [
        {
          text: "Raise Ube Cake to 30.",
          why: "It sold out.",
          action: "setParStock",
          productId: cake.id,
          parStock: 30,
        },
        {
          text: "Add a second rider.",
          why: "Slow Saturdays.",
          action: "openRiders",
          productId: null,
          parStock: null,
        },
      ],
    });
    await saveReport(week, {
      ...emptyReport,
      summary: "A good week.",
      lastWeek: [{ step: 0, result: "No sell-outs this week." }],
    });
    await db.orm.public.Product.where({ id: cake.id }).update({ parStock: 30 });

    const report = await getWeeklyReport();

    assert.equal(report.report?.summary, "A good week.");
    assert.ok(report.writtenAt);
    assert.deepEqual(report.weeks, [week, lastWeek]);
    assert.deepEqual(report.report?.lastWeek, [
      {
        text: "Raise Ube Cake to 30.",
        done: true,
        result: "No sell-outs this week.",
      },
      { text: "Add a second rider.", done: false, result: null },
    ]);
  });

  test("doesn't write reports for older weeks or weeks that haven't ended", async () => {
    const older = addDays(latestWeek(), -14);
    assert.equal((await getWeeklyReport(older)).report, null);
    await assert.rejects(
      getWeeklyReport(addDays(latestWeek(), 7)),
      /has ended/,
    );
    await assert.rejects(getWeeklyReport(addDays(latestWeek(), 1)), /Monday/);
  });
});

describe("PUT /admin/weekly-report/:week/steps/:step", () => {
  test("marks a step done and not done again", async () => {
    const cookie = await adminCookie();
    const week = latestWeek();
    await saveReport(week, {
      ...emptyReport,
      plan: [
        {
          text: "Pack Egg Tarts in a vented box.",
          why: "Soggy reviews.",
          action: "none",
          productId: null,
          parStock: null,
        },
      ],
    });
    const path = `/admin/weekly-report/${week}/steps/0`;

    assert.equal(
      (await request(path, { method: "PUT", cookie, body: { done: true } }))
        .status,
      204,
    );
    assert.equal((await getWeeklyReport()).report?.plan[0]?.done, true);

    assert.equal(
      (await request(path, { method: "PUT", cookie, body: { done: false } }))
        .status,
      204,
    );
    assert.equal((await getWeeklyReport()).report?.plan[0]?.done, false);
  });

  test("refuses steps that aren't in the plan", async () => {
    const cookie = await adminCookie();
    const week = latestWeek();
    await saveReport(week, emptyReport);

    const { status } = await request(`/admin/weekly-report/${week}/steps/0`, {
      method: "PUT",
      cookie,
      body: { done: true },
    });
    assert.equal(status, 400);
  });

  test("is for admins only", async () => {
    assert.equal((await request("/admin/weekly-report")).status, 401);
    assert.equal(
      (await request("/admin/weekly-report", { cookie: await signIn() }))
        .status,
      403,
    );
  });
});

process.on("beforeExit", () => void sql.end());
