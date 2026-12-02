import { db } from "../prisma/db.js";
import { findCustomer, getOrCreateCustomer } from "./cart.service.js";

export async function listAddresses(userId: string) {
  const customer = await findCustomer(userId);
  if (!customer) return [];

  return db.orm.public.CustomerAddress.where({ customerId: customer.id })
    .orderBy((address) => address.id.desc())
    .all();
}

export async function createAddress(
  userId: string,
  data: {
    street: string;
    barangay: string;
    city: string;
    province: string;
    phone: string;
  },
) {
  const customer = await getOrCreateCustomer(userId);

  return db.orm.public.CustomerAddress.create({
    ...data,
    customerId: customer.id,
  });
}