import { db } from "../prisma/db.js";
import type { Transaction } from "./order.service.js";
import { takesMessage } from "./product-cache.service.js";

export function findCustomer(userId: string) {
  return db.orm.public.Customer.where({ userId }).first();
}

export function getOrCreateCustomer(userId: string) {
  return db.orm.public.Customer.upsert({
    create: { userId },
    update: { userId },
    conflictOn: { userId },
  });
}

export async function listCartItems(userId: string) {
  const customer = await findCustomer(userId);
  if (!customer) return [];

  return db.orm.public.CartItem.where({ customerId: customer.id })
    .include("product")
    .orderBy((item) => item.productId.asc())
    .all();
}

// Adds the quantity in a single statement, without going over the stock.
// A message (null to clear it) replaces the one in the cart; left out keeps it.
export async function addToCart(
  userId: string,
  productId: number,
  quantity: number,
  message?: string | null,
) {
  const customer = await getOrCreateCustomer(userId);

  const plan = db.raw.sql`
    INSERT INTO "public"."CartItem" AS c ("customerId", "productId", "quantity", "selected")
    SELECT ${customer.id}, p."id", ${quantity}, false
    FROM "public"."Product" AS p
    WHERE p."id" = ${productId} AND p."stock" >= ${quantity}
      AND NOT p."customCake"
    ON CONFLICT ("customerId", "productId") DO UPDATE
    SET "quantity" = c."quantity" + EXCLUDED."quantity"
    WHERE c."quantity" + EXCLUDED."quantity" <= (
      SELECT "stock" FROM "public"."Product" WHERE "id" = c."productId"
    )
    RETURNING "productId", "quantity"
  `
    .returnsRow({
      productId: { codecId: "pg/int4@1", nullable: false },
      quantity: { codecId: "pg/int4@1", nullable: false },
    })
    .build();

  const [item] = await db.query(plan);
  if (!item || message === undefined) return item ?? null;

  const product = await findProduct(productId);
  await db.orm.public.CartItem.where({
    customerId: customer.id,
    productId,
  }).update({ message: product && takesMessage(product) ? message : null });

  return item;
}

export function findProduct(productId: number) {
  return db.orm.public.Product.where({
    id: productId,
    customCake: false,
  }).first();
}

export function updateCartItem(
  customerId: number,
  productId: number,
  changes: { quantity?: number; selected?: boolean },
) {
  return db.orm.public.CartItem.where({ customerId, productId }).update(changes);
}

export function removeCartItem(customerId: number, productId: number) {
  return db.orm.public.CartItem.where({ customerId, productId }).delete();
}

// Takes bought units out of the cart, and drops the line if none remain
export async function takeOutOfCart(
  tx: Transaction,
  customerId: number,
  lines: { productId: number; quantity: number }[],
) {
  for (const { productId, quantity } of lines) {
    const cartLine = { customerId, productId };
    const inCart = await tx.orm.public.CartItem.where(cartLine).first();
    if (!inCart) continue;

    const remaining = inCart.quantity - quantity;

    if (remaining > 0) {
      await tx.orm.public.CartItem.where(cartLine).update({
        quantity: remaining,
      });
    } else {
      await tx.orm.public.CartItem.where(cartLine).delete();
    }
  }
}
