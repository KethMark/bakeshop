import { db } from "../prisma/db.js";
import { findCustomer } from "./cart.service.js";
import { ORDER_DONE as DELIVERED } from "./order-status.js";

export const REVIEWS_PAGE_SIZE = 10;
const MAX_ID = 2147483647;

export type ReviewInput = { rating: number; comment: string | null };
export type RatingSummary = { average: number; count: number };

export class ReviewError extends Error {
  readonly status: 403 | 404;

  constructor(status: 403 | 404, message: string) {
    super(message);
    this.status = status;
  }
}

// Public reviews show "Ana C." instead of the full account name
export function shortName(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  const last = parts.at(-1);

  if (!first) return "Customer";
  if (parts.length === 1 || !last) return first;
  return `${first} ${last.charAt(0).toUpperCase()}.`;
}

async function findProduct(productId: number) {
  return db.orm.public.Product.where({
    id: productId,
    customCake: false,
  }).first();
}

// True when the customer has a delivered order that includes the product
async function hasReceived(customerId: number, productId: number) {
  const plan = db.raw.sql`
    SELECT EXISTS (
      SELECT 1
      FROM "public"."OrderItem" i
      JOIN "public"."CustomerOrder" o ON o."id" = i."orderId"
      WHERE o."customerId" = ${customerId}
        AND o."status" = ${DELIVERED}
        AND i."productId" = ${productId}
    ) AS "received"
  `
    .returnsRow({ received: { codecId: "pg/bool@1", nullable: false } })
    .build();

  const [row] = await db.query(plan);
  return row?.received ?? false;
}

// Average (one decimal) and number of reviews for every reviewed product
export async function ratingSummaries() {
  const plan = db.raw.sql`
    SELECT
      "productId",
      count(*)::int4 AS "count",
      round(avg("rating"), 1)::float8 AS "average"
    FROM "public"."ProductReview"
    GROUP BY "productId"
  `
    .returnsRow({
      productId: { codecId: "pg/int4@1", nullable: false },
      count: { codecId: "pg/int4@1", nullable: false },
      average: { codecId: "pg/float8@1", nullable: false },
    })
    .build();

  const rows = await db.query(plan);

  return new Map<number, RatingSummary>(
    rows.map(({ productId, average, count }) => [productId, { average, count }]),
  );
}

async function ratingSummary(productId: number): Promise<RatingSummary> {
  const plan = db.raw.sql`
    SELECT
      count(*)::int4 AS "count",
      coalesce(round(avg("rating"), 1), 0)::float8 AS "average"
    FROM "public"."ProductReview"
    WHERE "productId" = ${productId}
  `
    .returnsRow({
      count: { codecId: "pg/int4@1", nullable: false },
      average: { codecId: "pg/float8@1", nullable: false },
    })
    .build();

  const [row] = await db.query(plan);
  return row ?? { average: 0, count: 0 };
}

// Newest first, 10 at a time. Pass the last page's nextCursor for more.
export async function listReviews(productId: number, cursor?: number) {
  if (!(await findProduct(productId))) {
    throw new ReviewError(404, "Product not found.");
  }

  const [summary, rows] = await Promise.all([
    ratingSummary(productId),
    db.orm.public.ProductReview.where({ productId })
      .where((review) => review.id.lt(cursor ?? MAX_ID))
      .include("customer", (customer) => customer.include("user"))
      .orderBy((review) => review.id.desc())
      // One extra row tells us whether there is another page
      .limit(REVIEWS_PAGE_SIZE + 1)
      .all(),
  ]);

  const page = rows.slice(0, REVIEWS_PAGE_SIZE);

  return {
    ...summary,
    reviews: page.map((review) => ({
      id: review.id,
      name: shortName(review.customer?.user.name ?? ""),
      rating: review.rating,
      comment: review.comment,
      createdAt: review.createdAt,
      updatedAt: review.updatedAt,
    })),
    nextCursor:
      rows.length > REVIEWS_PAGE_SIZE ? (page.at(-1)?.id ?? null) : null,
  };
}

function toOwnReview(review: {
  id: number;
  rating: number;
  comment: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  const { id, rating, comment, createdAt, updatedAt } = review;
  return { id, rating, comment, createdAt, updatedAt };
}

// For the product page: may I review this, and what did I write?
export async function getMyReview(userId: string, productId: number) {
  if (!(await findProduct(productId))) {
    throw new ReviewError(404, "Product not found.");
  }

  const customer = await findCustomer(userId);
  if (!customer) return { canReview: false, review: null };

  const [review, canReview] = await Promise.all([
    db.orm.public.ProductReview.where({
      customerId: customer.id,
      productId,
    }).first(),
    hasReceived(customer.id, productId),
  ]);

  return { canReview, review: review ? toOwnReview(review) : null };
}

// Writes the review, or replaces it if the customer already wrote one
export async function saveMyReview(
  userId: string,
  productId: number,
  { rating, comment }: ReviewInput,
) {
  if (!(await findProduct(productId))) {
    throw new ReviewError(404, "Product not found.");
  }

  const customer = await findCustomer(userId);

  if (!customer || !(await hasReceived(customer.id, productId))) {
    throw new ReviewError(
      403,
      "You can review this product once an order with it has been delivered.",
    );
  }

  const review = await db.orm.public.ProductReview.upsert({
    create: { productId, customerId: customer.id, rating, comment },
    update: { rating, comment, updatedAt: new Date() },
    conflictOn: { customerId: customer.id, productId },
  });

  return toOwnReview(review);
}

export async function deleteMyReview(userId: string, productId: number) {
  const customer = await findCustomer(userId);

  const removed =
    customer &&
    (await db.orm.public.ProductReview.where({
      customerId: customer.id,
      productId,
    }).delete());

  if (!removed) throw new ReviewError(404, "Review not found.");
}