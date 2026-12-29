import { db } from "../prisma/db.js";
import { findCustomer, getOrCreateCustomer } from "./cart.service.js";

export const MAX_ADDRESSES = 5;

export type AddressInput = {
  recipientName: string;
  label: string | null;
  street: string;
  barangay: string;
  city: string;
  province: string;
  phone: string;
  latitude: number;
  longitude: number;
  isDefault: boolean;
};

export class AddressError extends Error {
  readonly status: 404 | 422;

  constructor(status: 404 | 422, message: string) {
    super(message);
    this.status = status;
  }
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Locks the customer's row so that two address changes from the same
// customer run one after the other. This keeps the 5-address limit and the
// single default correct even when two requests arrive at once.
export async function lockCustomer(tx: Tx, customerId: number) {
  const lock = tx.raw.sql`
    SELECT "id" FROM "public"."Customer" WHERE "id" = ${customerId} FOR UPDATE
  `
    .returnsRow({ id: { codecId: "pg/int4@1", nullable: false } })
    .build();

  await tx.query(lock);
}

async function clearDefault(tx: Tx, customerId: number) {
  await tx.orm.public.CustomerAddress.where({
    customerId,
    isDefault: true,
  }).updateAll({ isDefault: false });
}

// Default first, then newest first
export async function listAddresses(userId: string) {
  const customer = await findCustomer(userId);
  if (!customer) return [];

  const addresses = await db.orm.public.CustomerAddress.where({
    customerId: customer.id,
  })
    .orderBy((address) => address.id.desc())
    .all();

  // At most 5 rows, so moving the default to the front here is cheap
  return addresses.sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
}

export async function findAddress(customerId: number, addressId: number) {
  return db.orm.public.CustomerAddress.where({
    id: addressId,
    customerId,
  }).first();
}

export async function createAddress(userId: string, data: AddressInput) {
  const customer = await getOrCreateCustomer(userId);

  return db.transaction(async (tx) => {
    await lockCustomer(tx, customer.id);

    const existing = await tx.orm.public.CustomerAddress.where({
      customerId: customer.id,
    }).all();

    if (existing.length >= MAX_ADDRESSES) {
      throw new AddressError(
        422,
        `You can save up to ${MAX_ADDRESSES} addresses. Delete one to add another.`,
      );
    }

    // The first address is always the default
    const isDefault = data.isDefault || existing.length === 0;
    if (isDefault) await clearDefault(tx, customer.id);

    return tx.orm.public.CustomerAddress.create({
      ...data,
      isDefault,
      customerId: customer.id,
    });
  });
}

export async function updateAddress(
  userId: string,
  addressId: number,
  data: AddressInput,
) {
  const customer = await findCustomer(userId);
  if (!customer) throw new AddressError(404, "Address not found.");

  return db.transaction(async (tx) => {
    await lockCustomer(tx, customer.id);

    const current = await tx.orm.public.CustomerAddress.where({
      id: addressId,
      customerId: customer.id,
    }).first();

    if (!current) throw new AddressError(404, "Address not found.");

    // The default can't be switched off directly; it moves when another
    // address is made the default, so the customer always has one.
    const isDefault = current.isDefault || data.isDefault;
    if (isDefault && !current.isDefault) await clearDefault(tx, customer.id);

    return tx.orm.public.CustomerAddress.where({
      id: addressId,
      customerId: customer.id,
    }).update({ ...data, isDefault });
  });
}

export async function deleteAddress(userId: string, addressId: number) {
  const customer = await findCustomer(userId);
  if (!customer) throw new AddressError(404, "Address not found.");

  await db.transaction(async (tx) => {
    await lockCustomer(tx, customer.id);

    // Past orders keep their own copy in OrderDelivery, so deleting is safe
    const removed = await tx.orm.public.CustomerAddress.where({
      id: addressId,
      customerId: customer.id,
    }).delete();

    if (!removed) throw new AddressError(404, "Address not found.");
    if (!removed.isDefault) return;

    // Hand the default to the newest remaining address
    const [next] = await tx.orm.public.CustomerAddress.where({
      customerId: customer.id,
    })
      .orderBy((address) => address.id.desc())
      .limit(1)
      .all();

    if (next) {
      await tx.orm.public.CustomerAddress.where({ id: next.id }).update({
        isDefault: true,
      });
    }
  });
}
