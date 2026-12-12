import { redis } from "../config/redis.js";

// The menu (GET /products) is kept in Redis for a minute, so most visits skip
// the three database queries behind it. Admin product changes clear it right
// away; orders and reviews show up when the minute runs out. If Redis can't
// be reached the menu is read from the database as usual.
const KEY = "products:list";
const TTL_SECONDS = 60;

// The cached menu, or a freshly built one that is then cached. fresh skips
// the cached copy, for screens that just changed something.
export async function cachedProductList<T>(build: () => Promise<T>, fresh = false) {
  if (redis && !fresh) {
    const cached = await redis.get<T>(KEY).catch(logError);
    if (cached) return cached;
  }

  const products = await build();
  await redis?.set(KEY, products, { ex: TTL_SECONDS }).catch(logError);
  return products;
}

export async function clearProductList() {
  await redis?.del(KEY).catch(logError);
}

function logError(error: unknown) {
  console.error("Product cache unavailable", error);
  return null;
}
