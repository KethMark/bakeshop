import { db } from "../prisma/db.js";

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

// Adds 1 in a single statement, without going over the stock
export async function addOneToCart(userId: string, productId: number) {
  const customer = await getOrCreateCustomer(userId);

  const plan = db.raw.sql`
    INSERT INTO "public"."CartItem" AS c ("customerId", "productId", "quantity", "selected")
    SELECT ${customer.id}, p."id", 1, false
    FROM "public"."Product" AS p
    WHERE p."id" = ${productId} AND p."stock" > 0
    ON CONFLICT ("customerId", "productId") DO UPDATE
    SET "quantity" = c."quantity" + 1
    WHERE c."quantity" < (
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
  return item ?? null;
}

export function findProduct(productId: number) {
  return db.orm.public.Product.where({ id: productId }).first();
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