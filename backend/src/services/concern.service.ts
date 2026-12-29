import { randomUUID } from "node:crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";

import {
  productImageBucket,
  productStorage,
} from "../config/product-storage.js";
import { db } from "../prisma/db.js";
import { findCustomer } from "./cart.service.js";
import { productImageUrl, toProductWebp } from "./product-image.service.js";
import { countMessage, DAY } from "./sugar-rate-limit.service.js";

// The ConcernTopic and ConcernStatus enums in prisma/contract.prisma; keep
// frontend/lib/concerns.ts in sync
export const ORDER_PROBLEM = "Order problem or refund";
export const CONCERN_TOPICS = [
  ORDER_PROBLEM,
  "Report a review",
  "Privacy request",
  "Account",
  "Other",
] as const;
export const CONCERN_STATUSES = ["New", "In progress", "Resolved"] as const;

// A customer can follow up on an open concern this many days after they
// sent it (or their last follow-up)
export const FOLLOW_UP_DAYS = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

// New concerns one account can send per day, so a script can't flood the
// admin page and the photo storage
export const CONCERNS_PER_DAY = 5;

export type ConcernInput = {
  topic: (typeof CONCERN_TOPICS)[number];
  // The order code, e.g. ORD-2026-AB12
  order: string | null;
  reviewId: number | null;
  message: string;
  source: "form" | "sugar";
};

export class ConcernError extends Error {
  readonly status: 404 | 415 | 422 | 429;

  constructor(status: 404 | 415 | 422 | 429, message: string) {
    super(message);
    this.status = status;
  }
}

// Saves a customer's concern for the admin Concerns page. Order problems
// need one of their own orders and a photo.
export async function createConcern(
  userId: string,
  input: ConcernInput,
  photo: Buffer | null,
) {
  const user = await db.orm.public.User.where({ id: userId }).first();
  if (!user) throw new ConcernError(404, "Please sign in again.");

  const customer = input.order ? await findCustomer(userId) : null;
  const order =
    input.order && customer
      ? await db.orm.public.CustomerOrder.where({
          orderId: input.order,
          customerId: customer.id,
        }).first()
      : null;

  if (input.order && !order) {
    throw new ConcernError(404, "Pick one of your orders.");
  }
  // One open concern per order: more goes in a follow-up on that one
  if (order) {
    const open = (await listMyConcerns(userId)).find(
      (concern) => concern.order === order.orderId && concern.status !== "Resolved",
    );
    if (open) {
      throw new ConcernError(
        422,
        `You already sent ${open.code} about this order. ${followUpNote(open.followUpFrom!)}`,
      );
    }
  }
  if (input.topic === ORDER_PROBLEM && (!order || !photo)) {
    throw new ConcernError(
      422,
      "For an order problem, pick the order and add a photo.",
    );
  }

  const { count } = await countMessage(
    `concern:user:${userId}:${DAY.name}`,
    DAY.seconds,
  );
  if (count > CONCERNS_PER_DAY) {
    throw new ConcernError(
      429,
      "You've sent a lot of messages today. Please try again tomorrow, or email us.",
    );
  }

  let photoKey: string | null = null;
  if (photo) {
    const image = await toProductWebp(photo, 1600);
    if ("status" in image) throw new ConcernError(image.status, image.message);
    photoKey = `concerns/${userId}/${randomUUID()}.webp`;
    await productStorage.send(
      new PutObjectCommand({
        Bucket: productImageBucket,
        Key: photoKey,
        Body: image.bytes,
        ContentType: "image/webp",
      }),
    );
  }

  const concern = await db.orm.public.Concern.create({
    userId,
    topic: input.topic,
    orderId: order?.id ?? null,
    reviewId: input.reviewId,
    message: input.message,
    photoKey,
    replyEmail: user.email,
    source: input.source,
  });
  return { id: concern.id, code: concernCode(concern.id) };
}

export function concernCode(id: number) {
  return `C-${1000 + id}`;
}

// "C-1024" → 24, or null for anything else
export function concernIdFromCode(code: string) {
  const match = /^C-(\d+)$/i.exec(code.trim());
  const id = match ? Number(match[1]) - 1000 : 0;
  return id > 0 ? id : null;
}

// Every concern, newest first, for the admin Concerns page (it filters by
// status in the browser), or only one customer's. Photo links work for an
// hour.
export async function listConcerns(userId?: string) {
  const concerns = await (
    userId ? db.orm.public.Concern.where({ userId }) : db.orm.public.Concern
  )
    .include("user")
    .include("order")
    .include("followUps")
    .orderBy((concern) => concern.id.desc())
    .all();

  // Reported reviews, with who wrote them, so the admin can open the
  // writer's page and remove it there
  const reviewIds = concerns.flatMap((concern) =>
    concern.reviewId ? [concern.reviewId] : [],
  );
  const reviews = reviewIds.length
    ? await db.orm.public.ProductReview.where((review) =>
        review.id.in(reviewIds),
      )
        .include("customer", (customer) => customer.include("user"))
        .include("product")
        .all()
    : [];

  // null once the review is removed
  function reviewSummary(id: number | null) {
    const review = reviews.find((r) => r.id === id);
    const writer = review?.customer?.user;
    return review && writer
      ? {
          id: review.id,
          product: review.product?.name ?? "",
          comment: review.comment,
          writer: { id: writer.id, name: writer.name },
        }
      : null;
  }

  return Promise.all(
    concerns.map(async (concern) => ({
      id: concern.id,
      code: concernCode(concern.id),
      topic: concern.topic,
      status: concern.status,
      message: concern.message,
      source: concern.source,
      createdAt: concern.createdAt,
      resolvedAt: concern.resolvedAt,
      customer: {
        id: concern.user.id,
        name: concern.user.name,
        email: concern.replyEmail,
      },
      order: concern.order?.orderId ?? null,
      review: reviewSummary(concern.reviewId),
      photo: concern.photoKey ? await productImageUrl(concern.photoKey) : null,
      // Oldest first, shown under the first message
      followUps: concern.followUps
        .toSorted((a, b) => a.id - b.id)
        .map(({ message, source, createdAt }) => ({ message, source, createdAt })),
    })),
  );
}

// "You can follow up from Dec 22." or "You can follow up now."
function followUpNote(from: Date) {
  return from.getTime() <= Date.now()
    ? "You can follow up on it now."
    : `You can follow up from ${from.toLocaleDateString("en-PH", { month: "short", day: "numeric", timeZone: "Asia/Manila" })}.`;
}

// A customer's own concerns, newest first, with what they may see: the
// status, and when they can follow up on one that's still open
export async function listMyConcerns(userId: string) {
  const concerns = await db.orm.public.Concern.where({ userId })
    .include("order")
    .include("followUps")
    .orderBy((concern) => concern.id.desc())
    .all();

  return concerns.map((concern) => {
    const lastSentAt = new Date(
      Math.max(
        new Date(concern.createdAt).getTime(),
        ...concern.followUps.map((f) => new Date(f.createdAt).getTime()),
      ),
    );
    return {
      id: concern.id,
      code: concernCode(concern.id),
      topic: concern.topic,
      status: concern.status,
      message: concern.message,
      order: concern.order?.orderId ?? null,
      createdAt: concern.createdAt,
      resolvedAt: concern.resolvedAt,
      followUps: concern.followUps.length,
      lastSentAt,
      // null once it's resolved: a new concern is sent instead
      followUpFrom:
        concern.status === "Resolved"
          ? null
          : new Date(lastSentAt.getTime() + FOLLOW_UP_DAYS * DAY_MS),
    };
  });
}

// Adds a customer's follow-up to their open concern, at least 5 days after
// they last wrote, and moves it back to New so the shop sees it again
export async function followUpConcern(
  userId: string,
  id: number,
  input: { message: string; source: "form" | "sugar" },
) {
  const concern = (await listMyConcerns(userId)).find((c) => c.id === id);
  if (!concern) throw new ConcernError(404, "Concern not found.");
  if (!concern.followUpFrom) {
    throw new ConcernError(
      422,
      `${concern.code} is resolved. Send a new message if you need more help.`,
    );
  }
  if (concern.followUpFrom.getTime() > Date.now()) {
    throw new ConcernError(422, followUpNote(concern.followUpFrom));
  }

  await db.transaction(async (tx) => {
    await tx.orm.public.ConcernFollowUp.create({ concernId: id, ...input });
    await tx.orm.public.Concern.where({ id }).update({
      status: "New",
      resolvedAt: null,
      resolvedById: null,
    });
  });
  return { code: concern.code };
}

// Moves a concern to another status. Resolving records who and when;
// reopening clears it.
export async function setConcernStatus(
  id: number,
  status: (typeof CONCERN_STATUSES)[number],
  adminId: string,
) {
  const resolved = status === "Resolved";
  const updated = await db.orm.public.Concern.where({ id }).update({
    status,
    resolvedAt: resolved ? new Date() : null,
    resolvedById: resolved ? adminId : null,
  });
  if (!updated) throw new ConcernError(404, "Concern not found.");
}
