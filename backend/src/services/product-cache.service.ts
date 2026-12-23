import { redis } from "../config/redis.js";
import { db } from "../prisma/db.js";
import { releaseUnpaidOrders } from "./payment.service.js";
import { productImageUrl } from "./product-image.service.js";
import { todaysPrices } from "./promo.service.js";
import { ratingSummaries } from "./review.service.js";
import { productSalesThisWeek } from "./sales.service.js";

// The menu (GET /products, Sugar's menu tools and smart search) is kept in
// Redis for a minute, so most visits skip the three database queries behind
// it. Admin product and promo changes clear it right away; orders and reviews show up
// when the minute runs out. If Redis can't be reached the menu is read from
// the database as usual.
const KEY = "products:list";
const TTL_SECONDS = 60;

// Smart search answers are kept for 10 minutes, so a repeated search doesn't
// call Claude again. Their key includes the menu the picks came from, so any
// change to the menu (a price, a description, something selling out) starts
// fresh instead of showing old picks.
const SEARCH_KEY = "products:search:";
const SEARCH_TTL_SECONDS = 600;

// The cached menu, or a freshly built one that is then cached: every product
// but the custom cake, newest first. fresh skips the cached copy, for screens
// that just changed something.
export function cachedProductList(fresh = false) {
  return cached(
    KEY,
    TTL_SECONDS,
    async () => {
      await releaseUnpaidOrders();
      const [rows, ratings, weeklySales, priceToday] = await Promise.all([
        db.orm.public.Product.where({ customCake: false })
          .orderBy((product) => product.id.desc())
          .all(),
        ratingSummaries(),
        productSalesThisWeek(),
        todaysPrices(),
      ]);
      const unitsThisWeek = new Map(
        weeklySales.map(({ productId, units }) => [productId, units]),
      );

      return Promise.all(
        rows.map(async (product) => ({
          ...product,
          // What it costs today, and the regular price while a promo lowers it
          ...priceToday(product),
          // Lists saved as JSON text; allergens stay null until filled in
          allergens: product.allergens === null
            ? null
            : (JSON.parse(product.allergens) as string[]),
          dietTags: JSON.parse(product.dietTags) as string[],
          takesMessage: takesMessage(product),
          // Products without reviews yet get { average: 0, count: 0 }
          rating: ratings.get(product.id) ?? { average: 0, count: 0 },
          // Units ordered in the last 7 days ("sold" is the all-time total)
          soldThisWeek: unitsThisWeek.get(product.id) ?? 0,
          image: await productImageUrl(product.image),
        })),
      );
    },
    fresh,
  );
}

// Whether customers can ask for a message on this product. Products the
// admin didn't set follow their category: Cakes take one.
export function takesMessage(product: {
  takesMessage: boolean | null;
  category: string;
}) {
  return product.takesMessage ?? product.category === "Cakes";
}

export type MenuProduct = Awaited<ReturnType<typeof cachedProductList>>[number];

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
