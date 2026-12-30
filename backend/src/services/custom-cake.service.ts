import { randomUUID } from "node:crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { generateText, Output } from "ai";
import { z } from "zod";

import {
  productImageBucket,
  productStorage,
} from "../config/product-storage.js";
import { db } from "../prisma/db.js";
import type { CakeDetails } from "../validators/custom-cake.validator.js";
import { SHOP_TIME_ZONE } from "./admin-overview.service.js";
import { claudeModel, claudeOptions } from "./ai-model.js";
import { findCustomer, getOrCreateCustomer } from "./cart.service.js";
import { createOrder, orderAddress } from "./order.service.js";
import { countMessage, DAY } from "./sugar-rate-limit.service.js";
import {
  deleteProductImage,
  productImageUrl,
  toProductWebp,
} from "./product-image.service.js";

// ---------------------------------------------------------------------------
// Price list. Estimates are worked out from it; the shop sets the final
// price. Keep in sync with what customers see: the page reads it from
// GET /api/v1/custom-cakes/options.

export const CAKE_SIZES = [
  { id: "6", label: '6" round', serves: "8 to 10 people", price: 900 },
  { id: "8", label: '8" round', serves: "15 to 20 people", price: 1300 },
  { id: "10", label: '10" round', serves: "25 to 30 people", price: 1800 },
  {
    id: "2tier",
    label: '2 tiers, 6" on 8"',
    serves: "30 to 35 people",
    price: 1900,
  },
] as const;

export const CAKE_FLAVORS = [
  "Ube chiffon",
  "Chocolate",
  "Mocha",
  "Vanilla chiffon",
] as const;

export const CAKE_FROSTINGS = [
  { id: "Buttercream", price: 0 },
  { id: "Whipped cream", price: 0 },
  { id: "Fondant", price: 300 },
] as const;

// Each decoration (a drip, flowers, a topper...) adds this much
export const DECORATION_PRICE = { low: 100, high: 250 };
export const MAX_DECORATIONS = 8;

// Custom cakes need this many days' notice
export const LEAD_DAYS = 3;
const MAX_DAYS_AHEAD = 90;

// Photos Sugar reads for one account per day, because each costs Claude
// credits
export const CAKE_PHOTOS_PER_DAY = 10;
// Sent requests, from the Custom cake page and Sugar together
export const CAKE_REQUESTS_PER_DAY = 5;

// Drafts nobody sent are cleared after a week, with their photos
const DRAFT_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export function cakeOptions() {
  return {
    sizes: CAKE_SIZES,
    flavors: CAKE_FLAVORS,
    frostings: CAKE_FROSTINGS,
    decorationPrice: DECORATION_PRICE,
    maxDecorations: MAX_DECORATIONS,
    leadDays: LEAD_DAYS,
    earliestDay: earliestDay(),
  };
}

// The price range for a cake, in pesos
export function estimate(details: {
  size: string;
  frosting: string;
  decorations: string[];
}) {
  const size = CAKE_SIZES.find((s) => s.id === details.size)?.price ?? 0;
  const frosting =
    CAKE_FROSTINGS.find((f) => f.id === details.frosting)?.price ?? 0;
  const count = details.decorations.length;
  return {
    low: size + frosting + count * DECORATION_PRICE.low,
    high: size + frosting + count * DECORATION_PRICE.high,
  };
}

export class CustomCakeError extends Error {
  readonly status: 404 | 409 | 422 | 429;

  constructor(status: 404 | 409 | 422 | 429, message: string) {
    super(message);
    this.status = status;
  }
}

// "2026-12-15": a date in shop time
function shopDay(date: Date) {
  return date.toLocaleDateString("en-CA", { timeZone: SHOP_TIME_ZONE });
}

// The first day a custom cake can be ready, in shop time
function earliestDay() {
  return shopDay(new Date(Date.now() + LEAD_DAYS * DAY_MS));
}

function checkNeedBy(needBy: Date | null) {
  if (!needBy) throw new CustomCakeError(422, "Pick when you need the cake.");
  if (shopDay(needBy) < earliestDay()) {
    throw new CustomCakeError(
      422,
      `Custom cakes need at least ${LEAD_DAYS} days. Pick a date from ${earliestDay()}.`,
    );
  }
  if (needBy.getTime() > Date.now() + MAX_DAYS_AHEAD * DAY_MS) {
    throw new CustomCakeError(
      422,
      `Pick a date within the next ${MAX_DAYS_AHEAD} days.`,
    );
  }
}

function createCode() {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 6).toUpperCase();
  return `CAKE-${new Date().getFullYear()}-${suffix}`;
}

type CakeRequestRow = NonNullable<
  Awaited<ReturnType<typeof db.orm.public.CustomCakeRequest.first>>
>;

// A request as the pages show it. Photo links work for an hour.
async function requestView(row: CakeRequestRow) {
  const decorations = z
    .array(z.string())
    .catch([])
    .parse(JSON.parse(row.decorations));
  return {
    code: row.code,
    status: row.status,
    photo: row.photoKey ? await productImageUrl(row.photoKey) : null,
    sugarNotes: row.sugarNotes,
    size: row.size,
    flavor: row.flavor,
    frosting: row.frosting,
    decorations,
    message: row.message,
    needBy: row.needBy,
    notes: row.notes,
    estimate: estimate({ size: row.size, frosting: row.frosting, decorations }),
    price: row.price === null ? null : Number(row.price),
    readyAt: row.readyAt,
    declineReason: row.declineReason,
    createdAt: row.createdAt,
  };
}

export type CakeRequestView = Awaited<ReturnType<typeof requestView>>;

function detailsRow(details: CakeDetails) {
  return {
    size: details.size,
    flavor: details.flavor,
    frosting: details.frosting,
    decorations: JSON.stringify(details.decorations),
    message: details.message,
    needBy: details.needBy,
    notes: details.notes,
  };
}

// ---------------------------------------------------------------------------
// Reading a photo

// What Sugar fills in from a photo. The flavor and date can't be seen, so
// the customer picks them.
const photoReadSchema = z.object({
  isCake: z.boolean(),
  sugarNotes: z.string(),
  size: z.enum(CAKE_SIZES.map((size) => size.id)),
  frosting: z.enum(CAKE_FROSTINGS.map((frosting) => frosting.id)),
  decorations: z.array(z.string()),
  message: z.string().nullable(),
});

async function readCakePhoto(bytes: Buffer) {
  // Claude reads a 1,000 px copy: the cake is just as clear, for about 80%
  // fewer tokens than a phone photo. The saved photo keeps its full size.
  const small = await toProductWebp(bytes, 1000);

  const { output } = await generateText({
    model: claudeModel,
    providerOptions: claudeOptions,
    output: Output.object({ schema: photoReadSchema }),
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `A customer of a bakeshop sent this photo of a cake they'd like made. Fill in the order form from it:
- isCake: false if the photo isn't a cake.
- sugarNotes: one or two friendly sentences to the customer on what you see (tiers, colors, frosting, decorations, any writing).
- size: the closest of ${CAKE_SIZES.map((s) => `"${s.id}" (${s.label})`).join(", ")}. Use "2tier" for any cake with 2 or more tiers.
- frosting: "Buttercream", "Whipped cream" or "Fondant", from how it looks.
- decorations: up to ${MAX_DECORATIONS} short names, like "Gold drip", "Buttercream roses", "Cake topper". Leave out the frosting itself.
- message: any writing on the cake or topper, exactly as shown, or null.`,
          },
          {
            type: "file",
            data: "bytes" in small ? small.bytes : bytes,
            mediaType: "image/webp",
          },
        ],
      },
    ],
  });

  return output;
}

// Converts and saves a customer's cake photo in the private bucket
async function savePhoto(customerId: number, file: Buffer) {
  const image = await toProductWebp(file);
  if ("status" in image) {
    throw new CustomCakeError(422, image.message);
  }
  const key = `custom-cakes/${customerId}/${randomUUID()}.webp`;
  await productStorage.send(
    new PutObjectCommand({
      Bucket: productImageBucket,
      Key: key,
      Body: image.bytes,
      ContentType: "image/webp",
    }),
  );
  return { key, bytes: image.bytes };
}

async function deleteOldDrafts() {
  const old = await db.orm.public.CustomCakeRequest.where({ status: "Draft" })
    .where((row) =>
      row.createdAt.lt(new Date(Date.now() - DRAFT_DAYS * DAY_MS)),
    )
    .all();
  for (const draft of old) {
    await db.orm.public.CustomCakeRequest.where({ id: draft.id }).deleteAll();
    if (draft.photoKey) await deleteProductImage(draft.photoKey);
  }
}

// Saves a draft request from a cake photo. Sugar fills in the details from
// the photo, unless they're given (Sugar in chat has already seen the photo,
// or the customer described the cake without one).
export async function createDraft(
  userId: string,
  file: Buffer | null,
  given?: { details: CakeDetails; sugarNotes: string },
) {
  // In the chat, Sugar's own photo limit covers it
  if (!given) {
    const { count } = await countMessage(
      `cake-photo:user:${userId}:${DAY.name}`,
      DAY.seconds,
    );
    if (count > CAKE_PHOTOS_PER_DAY) {
      throw new CustomCakeError(
        429,
        "Sugar has read enough photos for today. Fill in the details instead.",
      );
    }
  }

  const customer = await getOrCreateCustomer(userId);
  const photo = file && (await savePhoto(customer.id, file));
  void deleteOldDrafts().catch((error: unknown) =>
    console.error("Could not clear old custom cake drafts.", error),
  );

  let details: CakeDetails;
  let sugarNotes: string;
  if (given) {
    ({ details, sugarNotes } = given);
  } else {
    if (!photo) throw new CustomCakeError(422, "Choose a photo of the cake.");
    const read = await readCakePhoto(photo.bytes);
    if (!read.isCake) {
      await deleteProductImage(photo.key);
      throw new CustomCakeError(
        422,
        "That doesn't look like a cake. Try a photo of the cake you'd like.",
      );
    }
    sugarNotes = read.sugarNotes;
    details = {
      size: read.size,
      flavor: null,
      frosting: read.frosting,
      decorations: read.decorations
        .map((name) => name.trim().slice(0, 40))
        .filter(Boolean)
        .slice(0, MAX_DECORATIONS),
      message: read.message?.trim().slice(0, 40) || null,
      needBy: null,
      notes: null,
    };
  }

  const row = await db.orm.public.CustomCakeRequest.create({
    code: createCode(),
    customerId: customer.id,
    status: "Draft",
    photoKey: photo?.key ?? null,
    sugarNotes,
    ...detailsRow(details),
  });
  return requestView(row);
}

// ---------------------------------------------------------------------------
// Customer

async function myRequest(userId: string, code: string) {
  const customer = await findCustomer(userId);
  const row =
    customer &&
    (await db.orm.public.CustomCakeRequest.where({
      code: code.trim(),
      customerId: customer.id,
    }).first());
  if (!row) throw new CustomCakeError(404, "Custom cake request not found.");
  return row;
}

export async function getMyRequest(userId: string, code: string) {
  return requestView(await myRequest(userId, code));
}

// The customer's sent requests, newest first, for My Orders, with the
// order once the price is accepted
export async function listMyRequests(userId: string) {
  const customer = await findCustomer(userId);
  if (!customer) return [];
  const rows = await db.orm.public.CustomCakeRequest.where({
    customerId: customer.id,
  })
    .where((row) => row.status.neq("Draft"))
    .include("order")
    .orderBy((row) => row.id.desc())
    .all();
  return Promise.all(
    rows.map(async (row) => ({
      ...(await requestView(row)),
      orderCode: row.order?.orderId ?? null,
    })),
  );
}

// Sends a request to the shop: the draft from a photo when there's a code,
// or a new one without a photo
export async function sendRequest(
  userId: string,
  details: CakeDetails,
  code?: string | null,
) {
  if (!details.flavor) throw new CustomCakeError(422, "Pick a flavor.");
  checkNeedBy(details.needBy);

  const fields = {
    ...detailsRow(details),
    status: "New" as const,
    updatedAt: new Date(),
  };

  const draft = code ? await myRequest(userId, code) : null;
  if (draft && draft.status !== "Draft") {
    throw new CustomCakeError(409, "This request was already sent.");
  }

  const { count } = await countMessage(
    `cake-request:user:${userId}:${DAY.name}`,
    DAY.seconds,
  );
  if (count > CAKE_REQUESTS_PER_DAY) {
    throw new CustomCakeError(
      429,
      "You've sent a lot of cake requests today. Please try again tomorrow, or email us.",
    );
  }

  if (draft) {
    const row = await db.orm.public.CustomCakeRequest.where({
      id: draft.id,
    }).update(fields);
    if (!row) throw new CustomCakeError(404, "Custom cake request not found.");
    return requestView(row);
  }

  const customer = await getOrCreateCustomer(userId);
  const row = await db.orm.public.CustomCakeRequest.create({
    code: createCode(),
    customerId: customer.id,
    ...fields,
  });
  return requestView(row);
}

// The customer accepts the shop's price: the cake is ordered like any
// other order (cash on delivery), as one "Custom cake" at that price
export async function acceptPrice(
  userId: string,
  code: string,
  addressId: number,
) {
  const request = await myRequest(userId, code);
  if (request.status !== "Price sent" || request.price === null) {
    throw new CustomCakeError(409, "This request has no price to accept.");
  }
  const address = await orderAddress(userId, addressId);

  return db.transaction(async (tx) => {
    // Only one accept goes through, even if tapped twice
    const claimed = await tx.orm.public.CustomCakeRequest.where({
      id: request.id,
      status: "Price sent",
    }).update({ status: "Accepted", updatedAt: new Date() });
    if (!claimed) {
      throw new CustomCakeError(409, "This request has no price to accept.");
    }

    const product =
      (await tx.orm.public.Product.where({ customCake: true }).first()) ??
      (await tx.orm.public.Product.create({
        name: "Custom cake",
        category: "Cakes",
        price: "0",
        sold: 0,
        stock: 0,
        parStock: 0,
        image: request.photoKey ?? "",
        description: "Made to order from a customer's photo.",
        customCake: true,
      }));

    const order = await createOrder(tx, address, "cod", [
      { productId: product.id, quantity: 1, unitPrice: String(request.price) },
    ]);
    await tx.orm.public.CustomCakeRequest.where({ id: request.id }).update({
      orderId: order.id,
    });

    return { orderCode: order.orderId };
  });
}

// The customer cancels a request they sent, or turns down the price
export async function cancelMyRequest(userId: string, code: string) {
  const request = await myRequest(userId, code);
  if (request.status !== "New" && request.status !== "Price sent") {
    throw new CustomCakeError(409, "This request can't be cancelled now.");
  }
  await db.orm.public.CustomCakeRequest.where({ id: request.id }).update({
    status: "Cancelled",
    updatedAt: new Date(),
  });
}

// ---------------------------------------------------------------------------
// Admin

// Sent requests, newest first, with who sent them and the order once placed
export async function listRequests() {
  const rows = await db.orm.public.CustomCakeRequest.where((row) =>
    row.status.neq("Draft"),
  )
    .include("customer", (customer) => customer.include("user"))
    .include("order")
    .orderBy((row) => row.id.desc())
    .all();

  return Promise.all(
    rows.map(async (row) => ({
      ...(await requestView(row)),
      customer: {
        name: row.customer?.user?.name ?? "",
        email: row.customer?.user?.email ?? "",
      },
      orderCode: row.order?.orderId ?? null,
    })),
  );
}

async function sentRequest(code: string) {
  const row = await db.orm.public.CustomCakeRequest.where({
    code: code.trim(),
  }).first();
  if (!row || row.status === "Draft") {
    throw new CustomCakeError(404, "Custom cake request not found.");
  }
  return row;
}

// Sends the customer the final price and when the cake will be ready. The
// price can be changed until the customer accepts it.
export async function sendPrice(code: string, price: number, readyAt: Date) {
  const row = await sentRequest(code);
  if (row.status !== "New" && row.status !== "Price sent") {
    throw new CustomCakeError(409, "This request can't get a price now.");
  }
  await db.orm.public.CustomCakeRequest.where({ id: row.id }).update({
    status: "Price sent",
    price: price.toFixed(2),
    readyAt,
    updatedAt: new Date(),
  });
}

export async function declineRequest(code: string, reason: string) {
  const row = await sentRequest(code);
  if (row.status !== "New" && row.status !== "Price sent") {
    throw new CustomCakeError(409, "This request can't be declined now.");
  }
  await db.orm.public.CustomCakeRequest.where({ id: row.id }).update({
    status: "Declined",
    declineReason: reason,
    updatedAt: new Date(),
  });
}
