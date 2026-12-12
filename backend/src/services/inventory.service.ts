import { db } from "../prisma/db.js";
import { clearProductList } from "./product-cache.service.js";

// Stock changes from the Inventory page and from Sugar. The numbers are
// checked by the callers (restockSchema and parStockSchema).

// Adds units to a product's stock in one statement. Null if the product
// isn't found.
export async function restockProduct(id: number, quantity: number) {
  const plan = db.raw.sql`
    UPDATE "public"."Product"
    SET "stock" = "stock" + ${quantity}
    WHERE "id" = ${id} AND NOT "customCake"
    RETURNING "id", "name", "stock"
  `
    .returnsRow({
      id: { codecId: "pg/int4@1", nullable: false },
      name: { codecId: "pg/text@1", nullable: false },
      stock: { codecId: "pg/int4@1", nullable: false },
    })
    .build();

  const [product] = await db.query(plan);
  if (product) await clearProductList();
  return product ?? null;
}

// Sets a product's full stock level. Null if the product isn't found.
export async function setParStock(id: number, parStock: number) {
  const product = await db.orm.public.Product.where({
    id,
    customCake: false,
  }).update({
    parStock,
  });

  if (product) await clearProductList();
  return product
    ? { id: product.id, name: product.name, parStock: product.parStock }
    : null;
}
