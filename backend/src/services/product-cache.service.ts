import { redis } from "../config/redis.js";

// The menu (GET /products) is kept in Redis for a minute, so most visits skip
// the three database queries behind it. Admin product changes clear it right
// away; orders and reviews show up when the minute runs out. If Redis can't
// be reached the menu is read from the database as usual.
const KEY = "products:list";
const TTL_SECONDS = 60;

// Smart search answers are kept for 10 minutes, so a repeated search doesn't
// call Claude again. Their key includes the menu the picks came from, so any
// change to the menu (a price, a description, something selling out) starts
// fresh instead of showing old picks.
const SEARCH_KEY = "products:search:";
const SEARCH_TTL_SECONDS = 600;

// The cached menu, or a freshly built one that is then cached. fresh skips
// the cached copy, for screens that just changed something.
export function cachedProductList<T>(build: () => Promise<T>, fresh = false) {
  return cached(KEY, TTL_SECONDS, build, fresh);
}

// searchKey: a hash of the search and the menu it is picked from
export function cachedSearch<T>(searchKey: string, build: () => Promise<T>) {
  return cached(SEARCH_KEY + searchKey, SEARCH_TTL_SECONDS, build);
}

export async function clearProductList() {
  await redis?.del(KEY).catch(logError);
}

async function cached<T>(
  key: string,
  ttlSeconds: number,
  build: () => Promise<T>,
  fresh = false,
) {
  if (redis && !fresh) {
    const value = await redis.get<T>(key).catch(logError);
    if (value) return value;
  }

  const value = await build();
  await redis?.set(key, value, { ex: ttlSeconds }).catch(logError);
  return value;
}

function logError(error: unknown) {
  console.error("Product cache unavailable", error);
  return null;
}
