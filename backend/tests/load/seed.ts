// Fills a database with load test data: 1,000 signed-in customers with
// addresses, carts, reviews and 90 days of orders, plus one admin. Writes
// their session cookies to tests/load/.sessions.json for run.ts.
//
// Only runs against LOAD_TEST_DATABASE_URL, which must not be the app's
// DATABASE_URL. On Neon, point it at a branch made for the test. Running it
// again replaces the earlier load test rows and leaves every other row alone.
import "dotenv/config";
import { createHmac } from "node:crypto";
import { writeFileSync } from "node:fs";
import pg from "pg";

const url = process.env["LOAD_TEST_DATABASE_URL"];
const secret = process.env["BETTER_AUTH_SECRET"];
const users = Number(process.env["LOAD_TEST_USERS"] ?? 1000);

if (!url) throw new Error("Set LOAD_TEST_DATABASE_URL to the database to fill.");
if (url === process.env["DATABASE_URL"]) {
  throw new Error(
    "LOAD_TEST_DATABASE_URL is the app's DATABASE_URL. Use a separate database, like a Neon branch.",
  );
}
if (!secret) {
  throw new Error("Set BETTER_AUTH_SECRET to the API's secret, so the cookies are accepted.");
}

const client = new pg.Client({ connectionString: url });
await client.connect();

// Load test rows are told apart by these, so a rerun can remove them
const EMAIL_DOMAIN = "loadtest.invalid";
const PRODUCT_PREFIX = "Load test";

await client.query("BEGIN");

await client.query(
  `
  WITH c AS (
    SELECT cu."id" FROM "public"."Customer" cu
    JOIN "public"."user" u ON u."id" = cu."userId"
    WHERE u."email" LIKE '%@' || $1
  ), o AS (
    SELECT "id" FROM "public"."CustomerOrder" WHERE "customerId" IN (SELECT "id" FROM c)
  ), items AS (
    DELETE FROM "public"."OrderItem" WHERE "orderId" IN (SELECT "id" FROM o)
  ), deliveries AS (
    DELETE FROM "public"."OrderDelivery" WHERE "orderId" IN (SELECT "id" FROM o)
  ), carts AS (
    DELETE FROM "public"."CartItem" WHERE "customerId" IN (SELECT "id" FROM c)
  ), reviews AS (
    DELETE FROM "public"."ProductReview" WHERE "customerId" IN (SELECT "id" FROM c)
  )
  SELECT 1`,
  [EMAIL_DOMAIN],
);
await client.query(
  `
  WITH c AS (
    SELECT cu."id" FROM "public"."Customer" cu
    JOIN "public"."user" u ON u."id" = cu."userId"
    WHERE u."email" LIKE '%@' || $1
  ), orders AS (
    DELETE FROM "public"."CustomerOrder" WHERE "customerId" IN (SELECT "id" FROM c)
  ), addresses AS (
    DELETE FROM "public"."CustomerAddress" WHERE "customerId" IN (SELECT "id" FROM c)
  )
  SELECT 1`,
  [EMAIL_DOMAIN],
);
await client.query(
  `DELETE FROM "public"."Customer" WHERE "userId" IN
     (SELECT "id" FROM "public"."user" WHERE "email" LIKE '%@' || $1)`,
  [EMAIL_DOMAIN],
);
await client.query(`DELETE FROM "public"."user" WHERE "email" LIKE '%@' || $1`, [EMAIL_DOMAIN]);
await client.query(
  `DELETE FROM "public"."Product" p WHERE p."name" LIKE $1 || '%'
     AND NOT EXISTS (SELECT 1 FROM "public"."OrderItem" i WHERE i."productId" = p."id")`,
  [PRODUCT_PREFIX],
);

// 30 products with stock that won't run out during a run
await client.query(
  `
  INSERT INTO "public"."Product"
    ("name", "category", "price", "sold", "stock", "parStock", "image", "description")
  SELECT
    $1 || ' cake ' || n,
    (ARRAY['Cakes', 'Cupcakes', 'Tarts', 'Seasonal'])[1 + n % 4],
    (150 + (n * 37) % 900)::numeric(12, 2),
    0, 1000000, 20,
    'products/load-test.webp',
    'Made for the load test'
  FROM generate_series(1, 30) AS n`,
  [PRODUCT_PREFIX],
);

// Customers, plus one admin (n = 0), each with a session good for 7 days
const accounts = await client.query<{ n: number; token: string }>(
  `
  WITH new_users AS (
    INSERT INTO "public"."user" ("id", "name", "email", "emailVerified", "role", "createdAt")
    SELECT
      'loadtest-' || n,
      CASE WHEN n = 0 THEN 'Load Test Admin' ELSE 'Load Test Customer ' || n END,
      'loadtest-' || n || '@' || $1,
      true,
      CASE WHEN n = 0 THEN 'ADMIN' ELSE 'USER' END,
      now() - random() * interval '180 days'
    FROM generate_series(0, $2::int) AS n
    RETURNING "id"
  )
  INSERT INTO "public"."session" ("id", "token", "userId", "expiresAt", "updatedAt")
  SELECT "id" || '-session', "id" || '-' || gen_random_uuid(), "id", now() + interval '7 days', now()
  FROM new_users
  RETURNING substring("userId" from 10)::int AS n, "token"`,
  [EMAIL_DOMAIN, users],
);

const addresses = await client.query<{ n: number; addressId: number }>(
  `
  WITH new_customers AS (
    INSERT INTO "public"."Customer" ("userId")
    SELECT 'loadtest-' || n FROM generate_series(1, $1::int) AS n
    RETURNING "id", "userId"
  )
  INSERT INTO "public"."CustomerAddress"
    ("customerId", "recipientName", "label", "street", "barangay", "city",
     "province", "phone", "latitude", "longitude", "isDefault")
  SELECT "id", 'Load Test Customer', 'Home', 'Purok 3', 'Sawang', 'Guindulman',
    'Bohol', '09171234567', 9.7614, 124.4848, true
  FROM new_customers
  RETURNING (SELECT substring("userId" from 10)::int FROM new_customers nc WHERE nc."id" = "customerId") AS n,
    "id" AS "addressId"`,
  [users],
);

// About 5 orders per customer over the last 90 days, with 1 to 3 items each
await client.query(
  `
  WITH c AS (
    SELECT cu."id" FROM "public"."Customer" cu
    JOIN "public"."user" u ON u."id" = cu."userId"
    WHERE u."email" LIKE '%@' || $1
  ), new_orders AS (
    INSERT INTO "public"."CustomerOrder"
      ("customerId", "orderId", "status", "paymentMethod", "shippingFee", "createdAt")
    SELECT
      c."id",
      'LT-' || c."id" || '-' || k,
      CASE
        WHEN r < 0.75 THEN 'Done'
        WHEN r < 0.85 THEN 'Cancelled'
        WHEN r < 0.92 THEN 'In process'
        WHEN r < 0.97 THEN 'Baking'
        ELSE 'Out for delivery'
      END,
      (ARRAY['cod', 'gcash', 'card'])[1 + floor(random() * 3)::int],
      50,
      now() - random() * interval '90 days'
    FROM c
    CROSS JOIN LATERAL generate_series(1, 2 + floor(random() * 7 + c."id" * 0)::int) AS k
    CROSS JOIN LATERAL (SELECT random() + k * 0 AS r) s
    RETURNING "id"
  ), new_deliveries AS (
    INSERT INTO "public"."OrderDelivery"
      ("orderId", "recipientName", "street", "barangay", "city", "province", "phone", "latitude", "longitude")
    SELECT "id", 'Load Test Customer', 'Purok 3', 'Sawang', 'Guindulman', 'Bohol', '09171234567', 9.7614, 124.4848
    FROM new_orders
  )
  INSERT INTO "public"."OrderItem" ("orderId", "productId", "quantity", "unitPrice")
  SELECT DISTINCT ON (o."id", p."id") o."id", p."id", 1 + floor(random() * 3)::int, p."price"
  FROM new_orders o
  CROSS JOIN LATERAL (
    SELECT "id", "price" FROM "public"."Product"
    WHERE "name" LIKE $2 || '%'
    ORDER BY random() + o."id" * 0
    LIMIT 1 + floor(random() * 3)::int
  ) p`,
  [EMAIL_DOMAIN, PRODUCT_PREFIX],
);

// Two cart items and about one review per customer
await client.query(
  `
  WITH c AS (
    SELECT cu."id", row_number() OVER (ORDER BY cu."id") AS n FROM "public"."Customer" cu
    JOIN "public"."user" u ON u."id" = cu."userId"
    WHERE u."email" LIKE '%@' || $1
  ), p AS (
    SELECT "id", row_number() OVER (ORDER BY "id") - 1 AS n FROM "public"."Product"
    WHERE "name" LIKE $2 || '%'
  ), carts AS (
    INSERT INTO "public"."CartItem" ("customerId", "productId", "quantity", "selected")
    SELECT c."id", p."id", 1, true FROM c JOIN p ON p.n IN (c.n % 30, (c.n + 7) % 30)
  )
  INSERT INTO "public"."ProductReview" ("customerId", "productId", "rating", "comment")
  SELECT c."id", p."id", 3 + floor(random() * 3)::int, 'Load test review'
  FROM c JOIN p ON p.n = (c.n * 11) % 30
  WHERE random() < 0.9`,
  [EMAIL_DOMAIN, PRODUCT_PREFIX],
);

await client.query("COMMIT");
await client.query("ANALYZE");

const counts = await client.query<{ orders: number; items: number }>(
  `SELECT (SELECT count(*) FROM "public"."CustomerOrder")::int AS orders,
          (SELECT count(*) FROM "public"."OrderItem")::int AS items`,
);
await client.end();

// The signed cookie a browser would send for a session token
function cookieFor(token: string) {
  const signature = createHmac("sha256", secret!).update(token).digest("base64");
  return `better-auth.session_token=${encodeURIComponent(`${token}.${signature}`)}`;
}

const addressOf = new Map(addresses.rows.map(({ n, addressId }) => [n, addressId]));
const sessions = {
  admin: cookieFor(accounts.rows.find(({ n }) => n === 0)!.token),
  customers: accounts.rows
    .filter(({ n }) => n > 0)
    .map(({ n, token }) => ({ cookie: cookieFor(token), addressId: addressOf.get(n)! })),
};
writeFileSync(new URL("./.sessions.json", import.meta.url), JSON.stringify(sessions));

console.log(
  `Seeded ${users} customers and 1 admin. The database now has ${counts.rows[0]!.orders} orders and ${counts.rows[0]!.items} order items.`,
);
