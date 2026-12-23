import { db } from "../prisma/db.js";
import { ORDER_CANCELLED } from "./order-status.js";

// Units and pesos ordered per product in the last 7 days, counting every
// placed order (stock goes down when an order is placed, so that's when it's
// "sold"). Cancelled orders are left out, since their stock went back.
// So are online orders that weren't paid. Best sellers first. Products with no orders in that time aren't
// included.
export async function productSalesThisWeek() {
  const plan = db.raw.sql`
    SELECT
      i."productId",
      p."name",
      sum(i."quantity")::int4 AS "units",
      sum(i."quantity" * i."unitPrice")::float8 AS "sales"
    FROM "public"."OrderItem" i
    JOIN "public"."CustomerOrder" o ON o."id" = i."orderId"
    JOIN "public"."Product" p ON p."id" = i."productId"
    WHERE o."createdAt" >= now() - interval '7 days'
      AND o."status" <> ${ORDER_CANCELLED}
      AND (o."paymentMethod" = 'cod' OR o."paidAt" IS NOT NULL)
    GROUP BY i."productId", p."name"
    ORDER BY "units" DESC, "sales" DESC
  `
    .returnsRow({
      productId: { codecId: "pg/int4@1", nullable: false },
      name: { codecId: "pg/text@1", nullable: false },
      units: { codecId: "pg/int4@1", nullable: false },
      sales: { codecId: "pg/float8@1", nullable: false },
    })
    .build();

  return db.query(plan);
}