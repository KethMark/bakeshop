import { randomUUID } from "node:crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";

import {
  productImageBucket,
  productStorage,
} from "../config/product-storage.js";
import { db } from "../prisma/db.js";
import { findCustomer } from "./cart.service.js";
import { ORDER_DONE as DELIVERED } from "./order-status.js";
import {
  deleteProductImage,
  productImageUrl,
  toProductWebp,
} from "./product-image.service.js";

export const REVIEWS_PAGE_SIZE = 10;
const MAX_ID = 2147483647;
// Keep in sync with frontend/lib/reviews.ts
export const MAX_REVIEW_PHOTOS = 3;
// The same 1,000 px the browser shrinks photos to (shrinkPhoto). Plenty for
// the full view, at a fraction of a phone photo's size.
const REVIEW_PHOTO_EDGE = 1000;

export type ReviewInput = {
  rating: number;
  comment: string | null;
  // Keys of the review's current photos to keep; the rest are removed
  keepPhotos: string[];
};
export type RatingSummary = { average: number; count: number };

export class ReviewError extends Error {
  readonly status: 403 | 404 | 415 | 422;

  constructor(status: 403 | 404 | 415 | 422, message: string) {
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

// Signed links for a review's photos (photoKeys is JSON text)
export function reviewPhotoUrls(photoKeys: string) {
  const keys: string[] = JSON.parse(photoKeys);
  return Promise.all(keys.map((key) => productImageUrl(key)));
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
    reviews: await Promise.all(
      page.map(async (review) => ({
        id: review.id,
        name: shortName(review.customer?.user.name ?? ""),
        rating: review.rating,
        comment: review.comment,
        photos: await reviewPhotoUrls(review.photoKeys),
        createdAt: review.createdAt,
        updatedAt: review.updatedAt,
      })),
    ),
    nextCursor:
      rows.length > REVIEWS_PAGE_SIZE ? (page.at(-1)?.id ?? null) : null,
  };
}

// The customer's own review. Each photo carries its key, so the review
// dialog can say which ones to keep when it saves.
export async function toOwnReview(review: {
  id: number;
  rating: number;
  comment: string | null;
  photoKeys: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  const { id, rating, comment, photoKeys, createdAt, updatedAt } = review;
  const keys: string[] = JSON.parse(photoKeys);
  const photos = await Promise.all(
    keys.map(async (key) => ({ key, url: await productImageUrl(key) })),
  );
  return { id, rating, comment, photos, createdAt, updatedAt };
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

  return { canReview, review: review ? await toOwnReview(review) : null };
}

// Writes the review, or replaces it if the customer already wrote one.
// photos are new uploads, added after the kept ones.
export async function saveMyReview(
  userId: string,
  productId: number,
  { rating, comment, keepPhotos }: ReviewInput,
  photos: Buffer[] = [],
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

  const existing = await db.orm.public.ProductReview.where({
    customerId: customer.id,
    productId,
  }).first();
  // Only the review's own photos can be kept
  const oldKeys: string[] = JSON.parse(existing?.photoKeys ?? "[]");
  const kept = oldKeys.filter((key) => keepPhotos.includes(key));

  if (kept.length + photos.length > MAX_REVIEW_PHOTOS) {
    throw new ReviewError(422, `Add up to ${MAX_REVIEW_PHOTOS} photos.`);
  }

  // Converts every new photo first, so a bad one stops the save before any upload
  const converted = await Promise.all(
    photos.map(async (file) => {
      const image = await toProductWebp(file, REVIEW_PHOTO_EDGE);
      if ("status" in image) throw new ReviewError(image.status, image.message);
      return {
        bytes: image.bytes,
        key: `reviews/${customer.id}/${randomUUID()}.webp`,
      };
    }),
  );
  await Promise.all(
    converted.map(({ key, bytes }) =>
      productStorage.send(
        new PutObjectCommand({
          Bucket: productImageBucket,
          Key: key,
          Body: bytes,
          ContentType: "image/webp",
        }),
      ),
    ),
  );

  const photoKeys = JSON.stringify([
    ...kept,
    ...converted.map((photo) => photo.key),
  ]);
  const review = await db.orm.public.ProductReview.upsert({
    create: { productId, customerId: customer.id, rating, comment, photoKeys },
    update: { rating, comment, photoKeys, updatedAt: new Date() },
    conflictOn: { customerId: customer.id, productId },
  });

  await Promise.all(
    oldKeys
      .filter((key) => !kept.includes(key))
      .map((key) => deleteProductImage(key)),
  );

  return toOwnReview(review);
}

export async function deleteMyReview(userId: string, productId: number) {
  const customer = await findCustomer(userId);
  if (!customer) throw new ReviewError(404, "Review not found.");
  await deleteReviewWhere({ customerId: customer.id, productId });
}

// Admins: removes a customer's review (found by its id) and its photos
export async function removeReview(userId: string, reviewId: number) {
  const customer = await findCustomer(userId);
  if (!customer) throw new ReviewError(404, "Review not found.");
  await deleteReviewWhere({ customerId: customer.id, id: reviewId });
}

async function deleteReviewWhere(
  where: { customerId: number } & ({ productId: number } | { id: number }),
) {
  const removed = await db.orm.public.ProductReview.where(where).delete();
  if (!removed) throw new ReviewError(404, "Review not found.");

  const keys: string[] = JSON.parse(removed.photoKeys);
  await Promise.all(keys.map((key) => deleteProductImage(key)));
}

// Admins: removes one photo (by its place in the list) and keeps the review
export async function removeReviewPhoto(
  userId: string,
  reviewId: number,
  index: number,
) {
  const customer = await findCustomer(userId);
  const review =
    customer &&
    (await db.orm.public.ProductReview.where({
      customerId: customer.id,
      id: reviewId,
    }).first());
  if (!review) throw new ReviewError(404, "Review not found.");

  const keys: string[] = JSON.parse(review.photoKeys);
  const key = keys[index];
  if (!key) throw new ReviewError(404, "Photo not found.");

  await db.orm.public.ProductReview.where({ id: review.id }).update({
    photoKeys: JSON.stringify(keys.filter((_, i) => i !== index)),
  });
  await deleteProductImage(key);
}
