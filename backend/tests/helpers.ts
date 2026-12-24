import "dotenv/config";
import { spawn, type ChildProcess } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { createServer } from "node:net";
import { after, before, beforeEach } from "node:test";
import pg from "pg";

// Every test run wipes this database, so it must be a separate one with
// "test" in its name, never the app's DATABASE_URL
const url = process.env["TEST_DATABASE_URL"];

if (!url || !new URL(url).pathname.includes("test")) {
  throw new Error(
    'Set TEST_DATABASE_URL to an empty Postgres database with "test" in its name, like postgresql://postgres@localhost:5432/bakeshop_test',
  );
}

export const testDatabaseUrl = url;

// The app's own Prisma client, on the test database, for setting up data and
// checking what a request changed. Imported after DATABASE_URL is set, so
// tests import app code from here rather than from src.
process.env["DATABASE_URL"] = testDatabaseUrl;
export const { db } = await import("../src/prisma/db.js");
export const { findProduct } = await import("../src/services/cart.service.js");

const sql = new pg.Pool({ connectionString: testDatabaseUrl });
const authSecret = "bakeshop-api-tests-secret-0123456789";
// Where the API is running, for routes outside /api/v1
export let origin = "";

// Starts the API for this test file, and empties the database before each
// test so tests don't depend on each other
export function startApi(env: Record<string, string> = {}) {
  let server: ChildProcess;

  before(async () => {
    const port = await freePort();
    origin = `http://127.0.0.1:${port}`;

    server = spawn(process.execPath, ["--import", "tsx", "src/app.ts"], {
      stdio: ["ignore", "pipe", "inherit"],
      env: {
        ...process.env,
        PORT: String(port),
        BETTER_AUTH_URL: origin,
        BETTER_AUTH_SECRET: authSecret,
        // Image links are signed locally, so storage is never called
        AWS_ENDPOINT_URL_S3: "http://127.0.0.1:9000",
        AWS_REGION: "us-east-1",
        AWS_ACCESS_KEY_ID: "test",
        AWS_SECRET_ACCESS_KEY: "test",
        TOOL_APPROVAL_SECRET: "test",
        GOOGLE_CLIENT_ID: "test",
        GOOGLE_CLIENT_SECRET: "test",
        // Never text real customers from a test run
        SEMAPHORE_API_KEY: "",
        // Never call the real PayMongo; tests/payments.test.ts has a stand-in
        PAYMONGO_SECRET_KEY: "",
        ...env,
      },
    });

    await new Promise<void>((resolve, reject) => {
      server.once("exit", (code) =>
        reject(new Error(`The API stopped while starting (exit code ${code})`)),
      );
      server.stdout!.on("data", (chunk: Buffer) => {
        if (chunk.toString().includes("Bakeshop API running")) resolve();
      });
    });
  });

  beforeEach(() =>
    sql.query(`TRUNCATE "user", "Product", "SugarUsage", "WeeklyReport", "WeeklyPlanStepDone", "CustomCakeRequest", "Feedback" RESTART IDENTITY CASCADE`),
  );

  after(async () => {
    server.removeAllListeners("exit");
    server.kill();
    await Promise.all([sql.end(), db.close()]);
  });
}

function freePort() {
  return new Promise<number>((resolve) => {
    const probe = createServer().listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => resolve(port));
    });
  });
}

type RequestOptions = { method?: string; cookie?: string; body?: unknown };

// Calls the API under /api/v1 and returns the status and parsed body
export async function request(
  path: string,
  { method = "GET", cookie, body }: RequestOptions = {},
) {
  const response = await fetch(`${origin}/api/v1${path}`, {
    method,
    // A FormData body is sent as multipart, with fetch's own content-type
    headers: {
      ...(cookie && { cookie }),
      ...(body !== undefined &&
        !(body instanceof FormData) && { "content-type": "application/json" }),
    },
    ...(body !== undefined && {
      body: body instanceof FormData ? body : JSON.stringify(body),
    }),
  });

  const isJson = response.headers.get("content-type")?.includes("json");
  return {
    status: response.status,
    body: isJson ? await response.json() : await response.text(),
  };
}

// A signed-in account: a better-auth session row plus the signed cookie the
// browser would send with it
export async function signIn(name = "Maria Santos") {
  const userId = randomUUID();
  const token = randomUUID();

  await db.orm.public.User.create({
    id: userId,
    name,
    email: `${userId}@example.com`,
    emailVerified: true,
  });
  await db.orm.public.Session.create({
    id: randomUUID(),
    token,
    userId,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    updatedAt: new Date(),
  });

  const signature = createHmac("sha256", authSecret)
    .update(token)
    .digest("base64");
  return `better-auth.session_token=${encodeURIComponent(`${token}.${signature}`)}`;
}

export function addProduct(product: {
  name: string;
  price: string;
  stock: number;
  // JSON text, as the admin form saves them
  allergens?: string | null;
  dietTags?: string;
  category?: "Cakes" | "Cupcakes" | "Tarts" | "Seasonal";
  takesMessage?: boolean | null;
}) {
  return db.orm.public.Product.create({
    category: "Cakes",
    sold: 0,
    image: "products/test.webp",
    description: "Made for the API tests",
    ...product,
  });
}

// A delivery address at the bakeshop's barangay in Guindulman, Bohol
export const boholAddress = {
  recipientName: "Maria Santos",
  label: "Home",
  street: "Purok 3",
  barangay: "Sawang",
  city: "Guindulman",
  province: "Bohol",
  phone: "09171234567",
  latitude: 9.7614,
  longitude: 124.4848,
  isDefault: true,
};

// Saves boholAddress for the signed-in customer and returns its id
export async function addAddress(cookie: string) {
  const { status, body } = await request("/addresses", {
    method: "POST",
    cookie,
    body: boholAddress,
  });

  if (status !== 201) throw new Error(`Could not add the address: ${status}`);
  return body.id as number;
}
