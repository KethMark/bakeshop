import { randomUUID } from "node:crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { or } from "@prisma/orm-postgres/orm-client";
import { generateText, Output } from "ai";
import { z } from "zod";

import {
  productImageBucket,
  productStorage,
} from "../config/product-storage.js";
import { db } from "../prisma/db.js";
import type { riderProfileSchema } from "../validators/rider.validator.js";
import {
  isDelivering,
  updateOrderStatus,
} from "./admin-order.service.js";
import { SHOP_UTC_OFFSET } from "./admin-overview.service.js";
import {
  isFinal,
  ORDER_DONE,
  ORDER_OUT_FOR_DELIVERY,
} from "./order-status.js";
import { orderTotalCents, riderPosition } from "./order.service.js";
import {
  deleteProductImage,
  productImageUrl,
  toProductWebp,
} from "./product-image.service.js";
import { isoDay, riderStatus, shopDay } from "./rider-status.js";
import { visionModel } from "./sugar.service.js";

type MapPoint = { latitude: number; longitude: number };

type RiderProfileFields = z.output<typeof riderProfileSchema>;

// New photos from the Add rider or Edit details form. Left out on edit to
// keep the saved ones.
export type RiderIdPhotos = Partial<
  Record<"licenseFront" | "licenseBack" | "secondId", Buffer>
>;

export class RiderError extends Error {
  readonly status: 404 | 409 | 415 | 422;
  // The form field the problem is about, if any
  readonly field: string | undefined;

  constructor(status: 404 | 409 | 415 | 422, message: string, field?: string) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

// A license warns 30 days before it expires and blocks new orders once it has
const LICENSE_WARNING_DAYS = 30;

// ID details are deleted this long after a rider is removed
const KEEP_REMOVED_DAYS = 365;

const DAY_MS = 24 * 60 * 60 * 1000;


// Every rider, by name, with what they are doing right now, for the admin
// Riders page
export async function listRiders() {
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const riders = await db.orm.public.User.where({ role: "RIDER" })
    .include("riderLocation")
    .include("riderProfile")
    // Still open, or delivered recently enough to count for today
    .include("deliveries", (deliveries) =>
      deliveries
        .where((delivery) =>
          or(delivery.deliveredAt.isNull(), delivery.deliveredAt.gte(dayAgo)),
        )
        .include("order"),
    )
    .orderBy((user) => user.name.asc())
    .all();

  const today = shopDay(new Date());

  return riders.map((rider) => {
    const open = rider.deliveries.filter(
      ({ deliveredAt, order }) => !deliveredAt && order && !isFinal(order.status),
    );
    const onTheWay = open.filter(
      ({ order }) => order?.status === ORDER_OUT_FOR_DELIVERY,
    );

    return {
      id: rider.id,
      name: rider.name,
      email: rider.email,
      image: rider.image,
      status: riderStatus(rider.riderProfile),
      licenseExpiresAt: rider.riderProfile
        ? isoDay(rider.riderProfile.licenseExpiresAt)
        : null,
      assigned: open.length,
      // Cities of the orders they have out right now
      deliveringTo: [...new Set(onTheWay.map(({ city }) => city))],
      deliveredToday: rider.deliveries.filter(
        ({ deliveredAt }) => deliveredAt && shopDay(deliveredAt) === today,
      ).length,
      location: riderPosition(rider.riderLocation),
    };
  });
}

// Makes a signed-in account a rider, with the details from their valid ID.
// They have to sign in with Google once first, so the account exists. Riders
// added before details were asked for can be added again to fill them in.
export async function addRider(
  adminId: string,
  email: string,
  fields: RiderProfileFields,
  photos: RiderIdPhotos,
) {
  const user = await db.orm.public.User.where({ email })
    .include("riderProfile")
    .first();

  if (!user) {
    throw new RiderError(
      404,
      "No account uses that email yet. Ask them to sign in to the shop once with Google, then add them again.",
      "email",
    );
  }
  if (user.role === "ADMIN") {
    throw new RiderError(409, "That account is an admin.", "email");
  }
  if (user.role === "RIDER" && riderStatus(user.riderProfile) !== "Needs details") {
    throw new RiderError(409, `${user.name} is already a rider.`, "email");
  }

  await saveRiderProfile(adminId, user.id, fields, photos);
  return { id: user.id, name: user.name, email: user.email };
}

// Changes a rider's details, e.g. a renewed license
export async function updateRider(
  adminId: string,
  userId: string,
  fields: RiderProfileFields,
  photos: RiderIdPhotos,
) {
  const user = await db.orm.public.User.where({ id: userId, role: "RIDER" }).first();
  if (!user) throw new RiderError(404, "Rider not found.");

  await saveRiderProfile(adminId, userId, fields, photos);
  return { id: user.id, name: user.name, email: user.email };
}

// Saves the details and any new ID photos, and makes the account a rider.
// Photos are required the first time and kept when left out after that.
async function saveRiderProfile(
  adminId: string,
  userId: string,
  { emergencyConfirmed, consent: _consent, verified, ...fields }: RiderProfileFields,
  photos: RiderIdPhotos,
) {
  const saved = await db.orm.public.RiderProfile.where({ userId }).first();
  // A removed rider's old details don't carry over when they are added again
  const current = saved && !saved.removedAt ? saved : null;

  if (!current && !(photos.licenseFront && photos.licenseBack)) {
    throw new RiderError(
      422,
      "Add photos of the front and back of the driver's license.",
      "licenseFront",
    );
  }
  if (fields.secondIdType && !photos.secondId && !current?.secondIdKey) {
    throw new RiderError(422, "Add a photo of the second ID.", "secondId");
  }

  // Converts every new photo first, so a bad one stops the save before any upload
  const converted = await Promise.all(
    Object.entries(photos).map(async ([name, file]) => {
      const image = await toProductWebp(file);
      if ("status" in image) throw new RiderError(image.status, image.message, name);
      return { name, bytes: image.bytes, key: `rider-ids/${userId}/${randomUUID()}.webp` };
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
  const newKey = (name: keyof RiderIdPhotos) =>
    converted.find((photo) => photo.name === name)?.key;

  const keys = {
    licenseFrontKey: newKey("licenseFront") ?? current?.licenseFrontKey ?? "",
    licenseBackKey: newKey("licenseBack") ?? current?.licenseBackKey ?? "",
    secondIdKey: fields.secondIdType
      ? (newKey("secondId") ?? current?.secondIdKey ?? null)
      : null,
  };
  const now = new Date();
  // Verifying again isn't needed unless the license photos changed
  const keepVerified =
    current?.verifiedAt && !photos.licenseFront && !photos.licenseBack;

  const profile = {
    ...fields,
    // A second ID's number goes with it when the ID is taken off
    secondIdNumber: fields.secondIdType ? fields.secondIdNumber : null,
    ...keys,
    emergencyConfirmedAt: emergencyConfirmed
      ? (current?.emergencyConfirmedAt ?? now)
      : null,
    consentAt: current?.consentAt ?? now,
    verifiedAt: verified ? (keepVerified ? current.verifiedAt : now) : null,
    verifiedById: verified
      ? (keepVerified ? current.verifiedById : adminId)
      : null,
    removedAt: null,
    updatedAt: now,
  };

  try {
    await db.transaction(async (tx) => {
      await tx.orm.public.RiderProfile.upsert({
        create: { userId, ...profile },
        update: profile,
        conflictOn: { userId },
      });
      await tx.orm.public.User.where({ id: userId }).update({ role: "RIDER" });
    });
  } catch (error) {
    await Promise.all(converted.map(({ key }) => deleteProductImage(key)));
    throw error;
  }

  // Photos that were replaced or dropped
  const kept = new Set(Object.values(keys));
  await Promise.all(
    [saved?.licenseFrontKey, saved?.licenseBackKey, saved?.secondIdKey]
      .filter((key): key is string => !!key && !kept.has(key))
      .map(deleteProductImage),
  );
}

// What the ID photo says, to fill the form. The admin checks each field
// against the photo before saving, since the model can misread.
const idFieldsSchema = z.object({
  fullName: z.string().nullable(),
  birthday: z.string().nullable(),
  idNumber: z.string().nullable(),
  expiresAt: z.string().nullable(),
  address: z.string().nullable(),
});

export async function readRiderId(file: Buffer) {
  const image = await toProductWebp(file);
  if ("status" in image) throw new RiderError(image.status, image.message, "image");

  const { output } = await generateText({
    model: visionModel,
    // Plain JSON mode; the preview model may not take a JSON schema
    providerOptions: { groq: { structuredOutputs: false } },
    output: Output.object({ schema: idFieldsSchema }),
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `This is a photo of a Philippine ID card. Reply with JSON only, with these keys:
- fullName: first, middle and last name in normal order and capitalization, e.g. "Juan Santos Dela Cruz"
- birthday: date of birth as YYYY-MM-DD
- idNumber: the license or ID number exactly as printed
- expiresAt: expiry date as YYYY-MM-DD
- address: the address as printed, in normal capitalization
Use null for anything you can't read clearly. Don't guess.`,
          },
          { type: "image", image: image.bytes, mediaType: "image/webp" },
        ],
      },
    ],
  });

  // Dates the model wrote in another shape are dropped rather than trusted
  const date = (value: string | null) =>
    value && z.iso.date().safeParse(value).success ? value : null;

  return {
    fullName: output.fullName?.trim() || null,
    birthday: date(output.birthday),
    idNumber: output.idNumber?.trim().toUpperCase() || null,
    expiresAt: date(output.expiresAt),
    address: output.address?.trim() || null,
  };
}

// A rider's details for the View rider page. The ID photo links work for
// 5 minutes, since the photos are sensitive.
export async function getRider(userId: string) {
  const user = await db.orm.public.User.where({ id: userId, role: "RIDER" })
    .include("riderProfile")
    .first();
  if (!user) throw new RiderError(404, "Rider not found.");

  const profile = user.riderProfile?.removedAt ? null : user.riderProfile;
  const photo = (key: string | null) => (key ? productImageUrl(key, 300) : null);
  const expiresAt = profile && isoDay(profile.licenseExpiresAt);

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image,
    status: riderStatus(profile),
    profile: profile && {
      fullName: profile.fullName,
      birthday: isoDay(profile.birthday),
      mobile: profile.mobile,
      street: profile.street,
      barangay: profile.barangay,
      city: profile.city,
      province: profile.province,
      plateNumber: profile.plateNumber,
      licenseNumber: profile.licenseNumber,
      licenseExpiresAt: expiresAt,
      licenseExpiresSoon:
        !!expiresAt &&
        expiresAt <= isoDay(new Date(Date.now() + LICENSE_WARNING_DAYS * DAY_MS)),
      secondIdType: profile.secondIdType,
      secondIdNumber: profile.secondIdNumber,
      emergencyName: profile.emergencyName,
      emergencyRelationship: profile.emergencyRelationship,
      emergencyPhone: profile.emergencyPhone,
      emergencyConfirmedAt: profile.emergencyConfirmedAt,
      consentAt: profile.consentAt,
      verifiedAt: profile.verifiedAt,
      photos: {
        licenseFront: await photo(profile.licenseFrontKey),
        licenseBack: await photo(profile.licenseBackKey),
        secondId: await photo(profile.secondIdKey),
      },
    },
  };
}

// Deletes the ID details and photos of riders removed over a year ago
async function deleteOldRiderProfiles() {
  const old = await db.orm.public.RiderProfile.where((profile) =>
    profile.removedAt.lt(new Date(Date.now() - KEEP_REMOVED_DAYS * DAY_MS)),
  ).all();

  for (const profile of old) {
    await db.orm.public.RiderProfile.where({ userId: profile.userId }).deleteAll();
    await Promise.all(
      [profile.licenseFrontKey, profile.licenseBackKey, profile.secondIdKey]
        .filter((key): key is string => !!key)
        .map(deleteProductImage),
    );
  }
}

// Turns a rider back into a regular account. Orders they haven't delivered
// go back to "No rider yet".
export async function removeRider(userId: string) {
  return db.transaction(async (tx) => {
    const rider = tx.orm.public.User.where({ id: userId, role: "RIDER" });

    if (!(await rider.first())) throw new RiderError(404, "Rider not found.");
    if (await isDelivering(tx, userId)) {
      throw new RiderError(
        409,
        "This rider has an order out for delivery. Wait until it's delivered, or give it to another rider first.",
      );
    }

    await tx.orm.public.OrderDelivery.where({ riderId: userId })
      .where((delivery) => delivery.deliveredAt.isNull())
      .updateAll({ riderId: null });
    await tx.orm.public.RiderLocation.where({ riderId: userId }).deleteAll();
    // Their details are kept a year in case of an incident, then deleted
    await tx.orm.public.RiderProfile.where({ userId }).updateAll({
      removedAt: new Date(),
      verifiedAt: null,
      verifiedById: null,
    });
    await rider.update({ role: "USER" });
  });

  await deleteOldRiderProfiles();
}

// The rider's orders that aren't delivered yet, the ones on the way first
export async function listMyDeliveries(riderId: string) {
  const deliveries = await db.orm.public.OrderDelivery.where({ riderId })
    .where((delivery) => delivery.deliveredAt.isNull())
    .include("order", (order) =>
      order.include("items", (items) => items.include("product")),
    )
    .all();

  return deliveries
    .flatMap(({ order, ...delivery }) =>
      order && !isFinal(order.status)
        ? [
            {
              id: order.id,
              orderId: order.orderId,
              status: order.status,
              paymentMethod: order.paymentMethod,
              createdAt: order.createdAt,
              outForDeliveryAt: delivery.outForDeliveryAt,
              recipientName: delivery.recipientName,
              phone: delivery.phone,
              street: delivery.street,
              barangay: delivery.barangay,
              city: delivery.city,
              province: delivery.province,
              latitude: delivery.latitude,
              longitude: delivery.longitude,
              items: order.items.map((item) => ({
                productId: item.productId,
                name: item.product.name,
                quantity: item.quantity,
              })),
              // What to collect, since payment is cash on delivery
              total: orderTotalCents(order) / 100,
            },
          ]
        : [],
    )
    .toSorted(
      (a, b) =>
        Number(b.status === ORDER_OUT_FOR_DELIVERY) -
          Number(a.status === ORDER_OUT_FOR_DELIVERY) || a.id - b.id,
    );
}

// The rider starts a delivery or marks it delivered. Only their own orders,
// and only once it's on the way can it be marked delivered.
export async function updateDeliveryStatus(
  riderId: string,
  id: number,
  to: typeof ORDER_OUT_FOR_DELIVERY | typeof ORDER_DONE,
) {
  const delivery = await db.orm.public.OrderDelivery.where({
    orderId: id,
    riderId,
  })
    .include("order")
    .first();

  if (!delivery?.order) throw new RiderError(404, "Order not found.");
  if (to === ORDER_DONE && delivery.order.status !== ORDER_OUT_FOR_DELIVERY) {
    throw new RiderError(409, "Start the delivery first.");
  }

  return updateOrderStatus(id, to);
}

// Saves where the rider is. Only while they have an order on the way, so
// their position isn't kept when they aren't delivering.
export async function saveLocation(riderId: string, point: MapPoint) {
  return db.transaction(async (tx) => {
    if (!(await isDelivering(tx, riderId))) {
      throw new RiderError(409, "You have no order out for delivery.");
    }

    const location = { ...point, updatedAt: new Date() };
    await tx.orm.public.RiderLocation.upsert({
      create: { riderId, ...location },
      update: location,
      conflictOn: { riderId },
    });
  });
}

// A rider's delivered orders on one shop day ("2026-12-11"), oldest first,
// with the day's totals. For the admin's View rider page and the rider's
// Done tab.
export async function listRiderDay(riderId: string, date = shopDay(new Date())) {
  const start = new Date(`${date}T00:00:00${SHOP_UTC_OFFSET}`);
  const end = new Date(start.getTime() + DAY_MS);

  const deliveries = await db.orm.public.OrderDelivery.where({ riderId })
    .where((delivery) => delivery.deliveredAt.gte(start))
    .where((delivery) => delivery.deliveredAt.lt(end))
    .include("order", (order) =>
      order.include("items", (items) => items.include("product")),
    )
    .orderBy((delivery) => delivery.deliveredAt.asc())
    .all();

  const rows = deliveries.flatMap(({ order, ...delivery }) =>
    order && delivery.deliveredAt
      ? [
          {
            id: order.id,
            orderId: order.orderId,
            recipientName: delivery.recipientName,
            street: delivery.street,
            barangay: delivery.barangay,
            city: delivery.city,
            items: order.items.map((item) => ({
              productId: item.productId,
              name: item.product.name,
              quantity: item.quantity,
            })),
            itemCount: order.items.reduce((sum, { quantity }) => sum + quantity, 0),
            outForDeliveryAt: delivery.outForDeliveryAt,
            deliveredAt: delivery.deliveredAt,
            // Shop to door; empty for orders an admin finished without a start
            minutes: delivery.outForDeliveryAt
              ? Math.round(
                  (delivery.deliveredAt.getTime() -
                    delivery.outForDeliveryAt.getTime()) /
                    60_000,
                )
              : null,
            totalCents: orderTotalCents(order),
          },
        ]
      : [],
  );

  const timed = rows.flatMap(({ minutes }) => (minutes === null ? [] : [minutes]));

  return {
    date,
    delivered: rows.length,
    items: rows.reduce((sum, { itemCount }) => sum + itemCount, 0),
    // Cash on delivery, so this is what the rider should hand over
    collected: rows.reduce((sum, { totalCents }) => sum + totalCents, 0) / 100,
    averageMinutes: timed.length
      ? Math.round(timed.reduce((sum, minutes) => sum + minutes, 0) / timed.length)
      : null,
    deliveries: rows.map(({ totalCents, ...row }) => ({
      ...row,
      total: totalCents / 100,
    })),
  };
}
