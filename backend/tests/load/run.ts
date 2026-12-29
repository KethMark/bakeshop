// Sends shop traffic to a running API from the customers seed.ts made, then
// prints response times per endpoint and, when LOAD_TEST_DATABASE_URL is
// set, how many queries the database ran and which took the longest.
//
// Each virtual user acts like a shopper with the shop open: they browse,
// read reviews, use their cart, check their orders, and now and then check
// out. One admin keeps the overview and orders pages open.
//
//   LOAD_TEST_API_URL       the API to test (default http://127.0.0.1:4000)
//   LOAD_TEST_VUS           shoppers active at the same moment (default 100)
//   LOAD_TEST_SECONDS       how long to run (default 60)
//   LOAD_TEST_THINK_MS      average pause between a shopper's actions (default 2000)
import "dotenv/config";
import { readFileSync } from "node:fs";
import pg from "pg";

const origin = process.env["LOAD_TEST_API_URL"] ?? "http://127.0.0.1:4000";
const api = `${origin}/api/v1`;
const vus = Number(process.env["LOAD_TEST_VUS"] ?? 100);
const seconds = Number(process.env["LOAD_TEST_SECONDS"] ?? 60);
const thinkMs = Number(process.env["LOAD_TEST_THINK_MS"] ?? 2000);
const dbUrl = process.env["LOAD_TEST_DATABASE_URL"];

const sessions: {
  admin: string;
  customers: { cookie: string; addressId: number }[];
} = JSON.parse(readFileSync(new URL("./.sessions.json", import.meta.url), "utf8"));

type Shopper = (typeof sessions.customers)[number];

const timings = new Map<string, number[]>();
const failures = new Map<string, number>();
const failureSamples = new Set<string>();

async function call(label: string, path: string, cookie: string, method = "GET", body?: unknown) {
  const started = performance.now();
  let ok = false;
  let detail = "";
  try {
    const response = await fetch(`${api}${path}`, {
      method,
      headers: {
        cookie,
        ...(body !== undefined && { "content-type": "application/json" }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    const text = await response.text();
    // 409: the shopper already has 3 open orders, so the shop said no as it should
    ok = response.ok || (response.status === 409 && label === "POST /orders");
    detail = `${response.status} ${text.slice(0, 120)}`;
    if (ok && response.headers.get("content-type")?.includes("json")) return JSON.parse(text);
  } catch (error) {
    detail = String(error);
  } finally {
    const list = timings.get(label) ?? [];
    list.push(performance.now() - started);
    timings.set(label, list);
    if (!ok) {
      failures.set(label, (failures.get(label) ?? 0) + 1);
      if (failureSamples.size < 5) failureSamples.add(`${label}: ${detail}`);
    }
  }
  return null;
}

let productIds: number[] = [];

// One shopper action, picked by how often real shoppers do each
async function shop({ cookie, addressId }: Shopper) {
  const productId = productIds[Math.floor(Math.random() * productIds.length)]!;
  const roll = Math.random();

  if (roll < 0.35) {
    const products = await call("GET /products", "/products", cookie);
    if (Array.isArray(products) && products.length) {
      productIds = products.map((product: { id: number }) => product.id);
    }
  } else if (roll < 0.5) {
    await call("GET /products/:id/reviews", `/products/${productId}/reviews`, cookie);
  } else if (roll < 0.65) {
    await call("GET /cart", "/cart", cookie);
  } else if (roll < 0.75) {
    await call("POST /cart/items", "/cart/items", cookie, "POST", { productId, quantity: 1 });
  } else if (roll < 0.97) {
    await call("GET /orders/mine", "/orders/mine", cookie);
  } else {
    await call("POST /orders", "/orders", cookie, "POST", {
      items: [{ productId, quantity: 1 }],
      addressId,
      paymentMethod: "cod",
    });
  }
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const think = () => pause(thinkMs * (0.5 + Math.random()));

// Adds the session cache cookie the browser gets when the shop first checks
// who is signed in, so requests take the same path as a real browser's
async function withSessionCache(cookie: string) {
  const response = await fetch(`${origin}/api/auth/get-session`, {
    headers: { cookie },
  });
  const cached = response.headers
    .getSetCookie()
    .find((value) => value.startsWith("better-auth.session_data="));
  return cached ? `${cookie}; ${cached.split(";")[0]}` : cookie;
}

async function shopper(index: number, until: number) {
  const seeded = sessions.customers[index % sessions.customers.length]!;
  // Start spread over the first few seconds instead of all at once
  await pause(Math.random() * Math.min(5000, thinkMs));
  const session = { ...seeded, cookie: await withSessionCache(seeded.cookie) };
  while (Date.now() < until) {
    await shop(session);
    await think();
  }
}

// The admin dashboard refreshes the overview every minute and orders more often
async function admin(until: number) {
  const cookie = await withSessionCache(sessions.admin);
  while (Date.now() < until) {
    await call("GET /admin/overview", "/admin/overview", cookie);
    await call("GET /admin/orders", "/admin/orders", cookie);
    await pause(15_000);
  }
}

type QueryStats = Map<string, { query: string; calls: number; ms: number }>;

// Per query totals from pg_stat_statements, or null when it isn't installed
async function queryStats(client: pg.Client): Promise<QueryStats | null> {
  try {
    const { rows } = await client.query<{ id: string; query: string; calls: string; ms: number }>(
      `SELECT queryid::text AS id, query, calls, total_exec_time AS ms
       FROM pg_stat_statements WHERE dbid = (SELECT oid FROM pg_database WHERE datname = current_database())`,
    );
    return new Map(rows.map((row) => [row.id, { query: row.query, calls: Number(row.calls), ms: row.ms }]));
  } catch {
    return null;
  }
}

async function transactions(client: pg.Client) {
  const { rows } = await client.query<{ n: string }>(
    `SELECT (xact_commit + xact_rollback)::text AS n FROM pg_stat_database WHERE datname = current_database()`,
  );
  return Number(rows[0]!.n);
}

function percentile(sorted: number[], p: number) {
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]!;
}

const client = dbUrl ? new pg.Client({ connectionString: dbUrl }) : null;
await client?.connect();
const statsBefore = client && (await queryStats(client));
const transactionsBefore = client && (await transactions(client));

const first = await call("GET /products", "/products", sessions.admin);
productIds = Array.isArray(first) ? first.map((product: { id: number }) => product.id) : [];
if (!productIds.length) throw new Error(`No products came back from ${api}/products. Is the API running on the seeded database?`);
timings.clear();
failures.clear();

console.log(`Running ${vus} shoppers for ${seconds}s against ${api}...`);
const startedAt = Date.now();
const until = startedAt + seconds * 1000;
await Promise.all([admin(until), ...Array.from({ length: vus }, (_, i) => shopper(i, until))]);
const elapsed = (Date.now() - startedAt) / 1000;

const rows = [...timings].map(([label, list]) => {
  const sorted = [...list].sort((a, b) => a - b);
  return {
    endpoint: label,
    requests: list.length,
    failed: failures.get(label) ?? 0,
    "p50 ms": Math.round(percentile(sorted, 50)),
    "p95 ms": Math.round(percentile(sorted, 95)),
    "p99 ms": Math.round(percentile(sorted, 99)),
    "max ms": Math.round(sorted.at(-1)!),
  };
});
const total = rows.reduce((sum, row) => sum + row.requests, 0);
const failed = rows.reduce((sum, row) => sum + row.failed, 0);

console.log(`\n${total} requests in ${elapsed.toFixed(0)}s (${(total / elapsed).toFixed(1)}/s), ${failed} failed`);
console.table(rows.sort((a, b) => b.requests - a.requests));
if (failureSamples.size) console.log("Sample failures:\n  " + [...failureSamples].join("\n  "));

if (client) {
  const commits = (await transactions(client)) - transactionsBefore!;
  console.log(
    `\nDatabase: ${commits} transactions in ${elapsed.toFixed(0)}s, about ${Math.round((commits / elapsed) * 86400).toLocaleString()} a day at this pace.`,
  );

  const statsAfter = await queryStats(client);
  if (statsBefore && statsAfter) {
    const top = [...statsAfter]
      .map(([id, after]) => {
        const before = statsBefore.get(id);
        return { ...after, calls: after.calls - (before?.calls ?? 0), ms: after.ms - (before?.ms ?? 0) };
      })
      .filter(({ calls, query }) => calls > 0 && !query.includes("pg_stat"))
      .sort((a, b) => b.ms - a.ms)
      .slice(0, 10);
    const queries = top.reduce((sum, { calls }) => sum + calls, 0);
    console.log(`Top 10 queries by total time (${queries} calls between them):`);
    console.table(
      top.map(({ query, calls, ms }) => ({
        query: query.replace(/\s+/g, " ").slice(0, 90),
        calls,
        "total ms": Math.round(ms),
        "avg ms": Number((ms / calls).toFixed(2)),
      })),
    );
  } else {
    console.log("Run CREATE EXTENSION pg_stat_statements; on the database to see the slowest queries too.");
  }
  await client.end();
}
