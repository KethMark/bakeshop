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
import { createProductSchema, restockSchema } from "../validators/product.validator.js";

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

  await productStorage.send(
    new PutObjectCommand({
      ...object,
      Body: imageBytes,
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

export async function listProducts(_req: Request, res: Response) {
  const rows = await db.orm.public.Product.orderBy((product) =>
    product.id.desc(),
  ).all();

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

function parseProductId(value: unknown) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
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

  const { quantity } = body.data;

  const plan = db.raw.sql`
    UPDATE "public"."Product"
    SET "stock" = "stock" + ${quantity}
    WHERE "id" = ${id}
    RETURNING "id", "stock"
  `
    .returnsRow({
      id: { codecId: "pg/int4@1", nullable: false },
      stock: { codecId: "pg/int4@1", nullable: false },
    })
    .build();

  const [product] = await db.query(plan);

  if (!product) {
    res.status(404).json({ message: "Product not found." });
    return;
  }

  res.json(product);
}

// const updateProductSchema = createProductSchema.omit({ sold: true }).partial();

// export async function updateProduct(req: Request, res: Response) {
//   const id = parseProductId(req.params["id"]);

//   if (id === null) {
//     res.status(400).json({ message: "Invalid product ID." });
//     return;
//   }

//   const fields = updateProductSchema.safeParse(req.body);

//   if (!fields.success) {
//     res.status(422).json({
//       message: "Check the product fields.",
//       errors: fields.error.issues.map(({ path, message }) => ({
//         field: path.join("."),
//         message,
//       })),
//     });
//     return;
//   }

//   const { name, category, price, stock, description } = fields.data;

//   const changes = {
//     ...(name !== undefined && { name }),
//     ...(category !== undefined && { category }),
//     ...(price !== undefined && { price }),
//     ...(stock !== undefined && { stock }),
//     ...(description !== undefined && { description }),
//   };

//   if (Object.keys(changes).length === 0) {
//     res.status(422).json({ message: "Send at least one field to update." });
//     return;
//   }

//   const product = await db.orm.public.Product.where({ id }).update(changes);

//   if (!product) {
//     res.status(404).json({ message: "Product not found." });
//     return;
//   }

//   const imageUrl = await getSignedUrl(
//     productStorage,
//     new GetObjectCommand({ Bucket: productImageBucket, Key: product.image }),
//     { expiresIn: 3600 },
//   );

//   res.json({ ...product, price: Number(product.price), image: imageUrl });
// }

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
