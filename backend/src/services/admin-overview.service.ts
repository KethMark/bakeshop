import { db } from "../prisma/db.js";
import { ORDER_CANCELLED, ORDER_DONE } from "./order-status.js";
import { productSalesThisWeek } from "./sales.service.js";

// Days, months, and "this month" follow the shop's clock, not the server's
export const SHOP_TIME_ZONE = "Asia/Manila";
// Manila has no daylight saving, so its offset never changes
export const SHOP_UTC_OFFSET = "+08:00";

// The chart's longest range ("Last 3 months")
const CHART_DAYS = 90;

const TOP_PRODUCTS = 5;

// This month so far, and last month up to the same point in time, so early
// in the month the comparison is still fair. Sales are delivered ("Done")
// orders only, items plus delivery fee, since payment is cash on delivery.
// Cancelled orders, and online orders that weren't paid, don't count at all.
async function monthStats() {
  const plan = db.raw.sql`
    WITH b AS (
      SELECT
        now_local,
        date_trunc('month', now_local) AS month_start,
        date_trunc('month', now_local) - interval '1 month' AS prev_start,
        now_local - interval '1 month' AS prev_end
      FROM (SELECT now() AT TIME ZONE ${SHOP_TIME_ZONE} AS now_local) t
    ),
    o AS (
      SELECT
        o."customerId",
        o."status",
        placed >= b.month_start AS this_month,
        placed <= b.prev_end AS last_month,
        o."shippingFee" + coalesce(
          (SELECT sum(i."quantity" * i."unitPrice")
           FROM "public"."OrderItem" i
           WHERE i."orderId" = o."id"),
          0
        ) AS total
      FROM "public"."CustomerOrder" o
      CROSS JOIN b
      CROSS JOIN LATERAL (
        SELECT o."createdAt" AT TIME ZONE ${SHOP_TIME_ZONE} AS placed
      ) p
      WHERE placed >= b.prev_start AND o."status" <> ${ORDER_CANCELLED}
        AND (o."paymentMethod" = 'cod' OR o."paidAt" IS NOT NULL)
    ),
    u AS (
      SELECT u."createdAt" AT TIME ZONE ${SHOP_TIME_ZONE} AS joined
      FROM "public"."user" u
      WHERE u."role" = 'USER'
    )
    SELECT
      (SELECT coalesce(sum(total), 0) FROM o
        WHERE this_month AND "status" = ${ORDER_DONE})::float8 AS "salesNow",
      (SELECT coalesce(sum(total), 0) FROM o
        WHERE last_month AND "status" = ${ORDER_DONE})::float8 AS "salesPrev",
      (SELECT count(*) FROM o WHERE this_month)::int4 AS "ordersNow",
      (SELECT count(*) FROM o WHERE last_month)::int4 AS "ordersPrev",
      (SELECT count(*) FROM o
        WHERE this_month AND "status" = ${ORDER_DONE})::int4 AS "deliveredNow",
      (SELECT count(*) FROM u, b WHERE joined >= b.month_start)::int4
        AS "newCustomersNow",
      (SELECT count(*) FROM u, b
        WHERE joined >= b.prev_start AND joined <= b.prev_end)::int4
        AS "newCustomersPrev",
      -- Ordered this month and had ordered before this month
      (SELECT count(DISTINCT o."customerId") FROM o, b
        WHERE o.this_month AND EXISTS (
          SELECT 1 FROM "public"."CustomerOrder" earlier
          WHERE earlier."customerId" = o."customerId"
            AND earlier."createdAt" AT TIME ZONE ${SHOP_TIME_ZONE} < b.month_start
        ))::int4 AS "returningCustomers",
      (SELECT to_char(prev_end, 'YYYY-MM-DD') FROM b) AS "comparedTo"
  `
    .returnsRow({
      salesNow: { codecId: "pg/float8@1", nullable: false },
      salesPrev: { codecId: "pg/float8@1", nullable: false },
      ordersNow: { codecId: "pg/int4@1", nullable: false },
      ordersPrev: { codecId: "pg/int4@1", nullable: false },
      deliveredNow: { codecId: "pg/int4@1", nullable: false },
      newCustomersNow: { codecId: "pg/int4@1", nullable: false },
      newCustomersPrev: { codecId: "pg/int4@1", nullable: false },
      returningCustomers: { codecId: "pg/int4@1", nullable: false },
      comparedTo: { codecId: "pg/text@1", nullable: false },
    })
    .build();

  const [row] = await db.query(plan);
  if (!row) throw new Error("The overview stats query returned no row.");

  return {
    sales: { current: row.salesNow, previous: row.salesPrev },
    orders: {
      current: row.ordersNow,
      previous: row.ordersPrev,
      delivered: row.deliveredNow,
      inProcess: row.ordersNow - row.deliveredNow,
    },
    newCustomers: {
      current: row.newCustomersNow,
      previous: row.newCustomersPrev,
    },
    returningCustomers: row.returningCustomers,
    // Last month's comparison runs up to this date, e.g. "2026-11-05"
    comparedTo: row.comparedTo,
  };
}

// One row per day for the chart, oldest first, with 0 on days without
// orders. Sales count delivered orders; orders count every placed order
// that wasn't cancelled.
async function dailySales() {
  const plan = db.raw.sql`
    WITH days AS (
      SELECT d::date AS day
      FROM generate_series(
        (now() AT TIME ZONE ${SHOP_TIME_ZONE})::date - ${CHART_DAYS - 1}::int4,
        (now() AT TIME ZONE ${SHOP_TIME_ZONE})::date,
        interval '1 day'
      ) d
    ),
    o AS (
      SELECT
        (o."createdAt" AT TIME ZONE ${SHOP_TIME_ZONE})::date AS day,
        o."status",
        o."shippingFee" + coalesce(
          (SELECT sum(i."quantity" * i."unitPrice")
           FROM "public"."OrderItem" i
           WHERE i."orderId" = o."id"),
          0
        ) AS total
      FROM "public"."CustomerOrder" o
      WHERE o."createdAt" >= now() - make_interval(days => ${CHART_DAYS + 1})
        AND o."status" <> ${ORDER_CANCELLED}
        AND (o."paymentMethod" = 'cod' OR o."paidAt" IS NOT NULL)
    )
    SELECT
      to_char(days.day, 'YYYY-MM-DD') AS "date",
      coalesce(sum(o.total) FILTER (WHERE o."status" = ${ORDER_DONE}), 0)::float8
        AS "sales",
      count(o."day")::int4 AS "orders"
    FROM days
    LEFT JOIN o ON o."day" = days.day
    GROUP BY days.day
    ORDER BY days.day
  `
    .returnsRow({
      date: { codecId: "pg/text@1", nullable: false },
      sales: { codecId: "pg/float8@1", nullable: false },
      orders: { codecId: "pg/int4@1", nullable: false },
    })
    .build();

  return db.query(plan);
}

export async function getOverview() {
  const [stats, daily, weeklySales] = await Promise.all([
    monthStats(),
    dailySales(),
    productSalesThisWeek(),
  ]);

  return { stats, daily, topProducts: weeklySales.slice(0, TOP_PRODUCTS) };
}