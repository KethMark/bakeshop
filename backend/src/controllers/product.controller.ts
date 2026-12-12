import { randomUUID } from "node:crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { Request, Response } from "express";

import {
  productImageBucket,
  productStorage,
} from "../config/product-storage.js";
import { db } from "../prisma/db.js";
import { ratingSummaries } from "../services/review.service.js";
import { aiSearchProducts } from "../services/product-search.service.js";
import {
  aiSearchSchema,
  createProductSchema,
  parStockSchema,
  restockSchema,
  updateProductSchema,
} from "../validators/product.validator.js";
import {
  deleteProductImage,
  productImageUrl,
  toProductWebp,
} from "../services/product-image.service.js";
import { productSalesThisWeek } from "../services/sales.service.js";
import { restockProduct as addStock, setParStock } from "../services/inventory.service.js";

export async function createProduct(req: Request, res: Response) {
  const fields = createProductSchema.safeParse(req.body);

  if (!fields.success) {
    res.status(422).json({
      message: "Check the product fields.",
      errors: fields.error.issues.map(({ path, message }) => ({
        field: path.join("."),
        message,
      })),
    });
    return;
  }

  if (!req.file?.size) {
    res.status(422).json({
      field: "image",
      message: "Choose a product image.",
    });
    return;
  }

  const image = await toProductWebp(req.file.buffer);

  if ("status" in image) {
    res.status(image.status).json({ field: "image", message: image.message });
    return;
  }

  const object = {
    Bucket: productImageBucket,
    Key: `products/${randomUUID()}.webp`,
  };

  const imageUrl = await getSignedUrl(
    productStorage,
    new GetObjectCommand(object),
    { expiresIn: 3600 },
  );

  await productStorage.send(
    new PutObjectCommand({
      ...object,
      Body: image.bytes,
      ContentType: "image/webp",
    }),
  );

  let product;

  try {
    product = await db.orm.public.Product.create({
      ...fields.data,
      image: object.Key,
    });
  } catch (error) {
    const sqlState =
      typeof error === "object" && error !== null && "sqlState" in error
        ? String(error.sqlState)
        : "";

    const insertRejected =
      /^(22|23|42)/.test(sqlState) ||
      sqlState === "40001" ||
      sqlState === "40P01";

    if (insertRejected) {
      await productStorage
        .send(new DeleteObjectCommand(object))
        .catch((cause) => {
          console.error(
            "Could not remove unused product image",
            object.Key,
            cause,
          );
        });
    } else {
      console.error(
        "Verify the product row before removing its image",
        object.Key,
      );
    }

    throw error;
  }

  res.status(201).json({
    ...product,
    price: Number(product.price),
    image: imageUrl,
  });
}

export async function listProducts(req: Request, res: Response) {
  // Vercel's CDN keeps the menu for a minute (and serves it a little longer
  // while it refreshes), so most visits skip the API and the database.
  // ?fresh skips the cache, for screens that just changed a product.
  res.set(
    "Cache-Control",
    req.query["fresh"] === undefined
      ? "public, s-maxage=60, stale-while-revalidate=300"
      : "no-store",
  );

  const [rows, ratings, weeklySales] = await Promise.all([
    db.orm.public.Product.where({ customCake: false })
      .orderBy((product) => product.id.desc())
      .all(),
    ratingSummaries(),
    productSalesThisWeek(),
  ]);
    const unitsThisWeek = new Map(
    weeklySales.map(({ productId, units }) => [productId, units]),
  );

  const products = await Promise.all(
    rows.map(async (product) => ({
      ...product,
      price: Number(product.price),
      // Products without reviews yet get { average: 0, count: 0 }
      rating: ratings.get(product.id) ?? { average: 0, count: 0 },
            // Units ordered in the last 7 days ("sold" is the all-time total)
      soldThisWeek: unitsThisWeek.get(product.id) ?? 0,
      image: await productImageUrl(product.image),
    })),
  );

  res.json(products);
}

function parseProductId(value: unknown) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
}

// Edits a product's name, category, price and description, and its photo when a new
// image file comes with the form. Stock, sold and par level have their own
// routes. Past orders keep the price they were placed at.
export async function updateProduct(req: Request, res: Response) {
  const id = parseProductId(req.params["id"]);

  if (id === null) {
    res.status(400).json({ message: "Invalid product ID." });
    return;
  }

  const fields = updateProductSchema.safeParse(req.body);

  if (!fields.success) {
    res.status(422).json({
      message: "Check the product fields.",
      errors: fields.error.issues.map(({ path, message }) => ({
        field: path.join("."),
        message,
      })),
    });
    return;
  }

  const current = await db.orm.public.Product.where({
    id,
    customCake: false,
  }).first();

  if (!current) {
    res.status(404).json({ message: "Product not found." });
    return;
  }

  let newImageKey: string | undefined;

  if (req.file?.size) {
    const image = await toProductWebp(req.file.buffer);

    if ("status" in image) {
      res.status(image.status).json({ field: "image", message: image.message });
      return;
    }

    newImageKey = `products/${randomUUID()}.webp`;

    await productStorage.send(
      new PutObjectCommand({
        Bucket: productImageBucket,
        Key: newImageKey,
        Body: image.bytes,
        ContentType: "image/webp",
      }),
    );
  }

  let product;

  try {
    product = await db.orm.public.Product.where({ id }).update({
      ...fields.data,
      ...(newImageKey ? { image: newImageKey } : {}),
    });
  } catch (error) {
    if (newImageKey) await deleteProductImage(newImageKey);
    throw error;
  }

  if (!product) {
    // Deleted between the read and the update
    if (newImageKey) await deleteProductImage(newImageKey);
    res.status(404).json({ message: "Product not found." });
    return;
  }

  if (newImageKey) await deleteProductImage(current.image);

  res.json({
    ...product,
    price: Number(product.price),
    image: await productImageUrl(product.image),
  });
}

export async function restockProduct(req: Request, res: Response) {
  const id = parseProductId(req.params["id"]);

  if (id === null) {
    res.status(400).json({ message: "Invalid product ID." });
    return;
  }

  const body = restockSchema.safeParse(req.body);

  if (!body.success) {
    res.status(422).json({ message: "Enter a whole number from 1 to 1000." });
    return;
  }

  const product = await addStock(id, body.data.quantity);

  if (!product) {
    res.status(404).json({ message: "Product not found." });
    return;
  }

  res.json({ id: product.id, stock: product.stock });
}

export async function updateParStock(req: Request, res: Response) {
  const id = parseProductId(req.params["id"]);

  if (id === null) {
    res.status(400).json({ message: "Invalid product ID." });
    return;
  }

  const body = parStockSchema.safeParse(req.body);

  if (!body.success) {
    res.status(422).json({ message: "Enter a whole number from 1 to 10000." });
    return;
  }

  const product = await setParStock(id, body.data.parStock);

  if (!product) {
    res.status(404).json({ message: "Product not found." });
    return;
  }

  res.json({ id: product.id, parStock: product.parStock });
}

export async function deleteProduct(req: Request, res: Response) {
  const id = parseProductId(req.params["id"]);

  if (id === null) {
    res.status(400).json({ message: "Invalid product ID." });
    return;
  }

  let product;

  try {
    product = await db.orm.public.Product.where({ id }).delete();
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "sqlState" in error &&
      error.sqlState === "23503"
    ) {
      res.status(409).json({
        message: "This product is in a cart or order, so it can't be deleted.",
      });
      return;
    }
    throw error;
  }

  if (!product) {
    res.status(404).json({ message: "Product not found." });
    return;
  }

  await productStorage
    .send(
      new DeleteObjectCommand({
        Bucket: productImageBucket,
        Key: product.image,
      }),
    )
    .catch((cause) => {
      console.error("Could not remove product image", product.image, cause);
    });

  res.sendStatus(204);
}

// Smart search in the shop's search popup. limitSugar runs first, so each
// search counts toward the caller's Sugar limit.
export async function aiSearch(req: Request, res: Response) {
  const fields = aiSearchSchema.safeParse(req.body);
  if (!fields.success) {
    res.status(422).json({ message: fields.error.issues[0]?.message });
    return;
  }

  try {
    res.json(await aiSearchProducts(fields.data.query));
  } catch (error) {
    console.error("Smart search failed.", error);
    res.status(503).json({ message: "Smart search isn't available right now." });
  }
}
