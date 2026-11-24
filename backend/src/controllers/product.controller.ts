import { randomUUID } from "node:crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { Request, Response } from "express";
import sharp from "sharp";

import {
  productImageBucket,
  productStorage,
} from "../config/product-storage.js";
import { db } from "../prisma/db.js";
import { createProductSchema } from "../validators/product.validator.js";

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

  let imageBytes: Buffer;

  try {
    const image = sharp(req.file.buffer, { limitInputPixels: 24_000_000 });
    const { format } = await image.metadata();

    if (!["jpeg", "png", "webp"].includes(format ?? "")) {
      res.status(415).json({
        field: "image",
        message: "Choose a JPEG, PNG, or WebP image.",
      });
      return;
    }

    imageBytes = await image.autoOrient().webp().toBuffer();
  } catch {
    res.status(422).json({
      field: "image",
      message: "The image could not be read or exceeds 24 megapixels.",
    });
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

  await productStorage.send(new PutObjectCommand({
    ...object,
    Body: imageBytes,
    ContentType: "image/webp",
  }));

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
      await productStorage.send(new DeleteObjectCommand(object)).catch((cause) => {
        console.error("Could not remove unused product image", object.Key, cause);
      });
    } else {
      console.error("Verify the product row before removing its image", object.Key);
    }

    throw error;
  }

  res.status(201).json({
    ...product,
    price: Number(product.price),
    image: imageUrl,
  });
}

export async function listProducts(_req: Request, res: Response) {
  const rows = await db.orm.public.Product
    .orderBy((product) => product.id.desc())
    .all();

  const products = await Promise.all(
    rows.map(async (product) => ({
      ...product,
      price: Number(product.price),
      image: await getSignedUrl(
        productStorage,
        new GetObjectCommand({
          Bucket: productImageBucket,
          Key: product.image,
        }),
        { expiresIn: 3600 },
      ),
    })),
  );

  res.json(products);
}