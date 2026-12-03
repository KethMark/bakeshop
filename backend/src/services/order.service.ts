import { randomUUID } from "node:crypto";

import { db } from "../prisma/db.js";
import { listAddresses } from "./address.service.js";

type OrderLine = { productId: number; quantity: number };

export class OrderError extends Error {
  readonly status: 409 | 422;

  constructor(status: 409 | 422, message: string) {
    super(message);
    this.status = status;
  }
}

// Keep in sync with frontend/lib/shipping.ts, which shows the fee.
function calculateShippingFee(subtotalCents: number) {
  if (subtotalCents >= 5000_00) return "150.00";
  if (subtotalCents >= 3000_00) return "100.00";
  return "50.00";
}

function createOrderId() {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
  return `ORD-${new Date().getFullYear()}-${suffix}`;
}

export async function placeOrder(
  userId: string,
  items: OrderLine[],
  paymentMethod: "cod",
) {
  const [address] = await listAddresses(userId); // newest first

  if (!address) {
    throw new OrderError(422, "Add a delivery address first.");
  }

  const { customerId, street, barangay, city, province, phone } = address;

  // The same lock order for everyone, so two orders can't block each other
  const lines = [...items].sort((a, b) => a.productId - b.productId);

  return db.transaction(async (tx) => {
    const priced: (OrderLine & { unitPrice: string })[] = [];

    for (const { productId, quantity } of lines) {
      // Checks and takes the stock in one statement
      const takeStock = tx.raw.sql`
        UPDATE "public"."Product"
        SET "stock" = "stock" - ${quantity}, "sold" = "sold" + ${quantity}
        WHERE "id" = ${productId} AND "stock" >= ${quantity}
        RETURNING "price"
      `
        .returnsRow({ price: { codecId: "pg/numeric@1", nullable: false } })
        .build();

      const [product] = await tx.query(takeStock);

      if (!product) {
        const current = await tx.orm.public.Product.where({
          id: productId,
        }).first();
        throw new OrderError(
          409,
          current
            ? `Not enough stock for ${current.name}.`
            : "A product in your order is no longer available.",
        );
      }

      priced.push({ productId, quantity, unitPrice: String(product.price) });
    }

    const subtotalCents = priced.reduce(
      (sum, { unitPrice, quantity }) =>
        sum + Math.round(Number(unitPrice) * 100) * quantity,
      0,
    );

    const order = await tx.orm.public.CustomerOrder.create({
      customerId,
      orderId: createOrderId(),
      status: "In process",
      paymentMethod,
      shippingFee: calculateShippingFee(subtotalCents),
    });

    await tx.orm.public.OrderDelivery.create({
      orderId: order.id,
      street,
      barangay,
      city,
      province,
      phone,
    });

    for (const line of priced) {
      await tx.orm.public.OrderItem.create({ ...line, orderId: order.id });

      // Take the bought units out of the cart, and drop the line if none remain
      const cartLine = { customerId, productId: line.productId };
      const inCart = await tx.orm.public.CartItem.where(cartLine).first();
      if (!inCart) continue;

      const remaining = inCart.quantity - line.quantity;

      if (remaining > 0) {
        await tx.orm.public.CartItem.where(cartLine).update({
          quantity: remaining,
        });
      } else {
        await tx.orm.public.CartItem.where(cartLine).delete();
      }
    }

    return { orderId: order.orderId };
  });
}
