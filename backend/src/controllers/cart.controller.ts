import type { Request, Response } from "express";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import {
  productImageBucket,
  productStorage,
} from "../config/product-storage.js";
import * as cartService from "../services/cart.service.js";
import { takesMessage } from "../services/product-cache.service.js";
import { todaysPrices } from "../services/promo.service.js";
import {
  addCartItemSchema,
  updateCartItemSchema,
} from "../validators/cart.validator.js";

function parseProductId(value: unknown) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
}

export async function getCart(_req: Request, res: Response) {
  const [rows, priceToday] = await Promise.all([
    cartService.listCartItems(res.locals["userId"]),
    todaysPrices(),
  ]);

  const items = await Promise.all(
    rows.map(async ({ product, quantity, selected, message }) => ({
      product: {
        ...product!,
        ...priceToday(product!),
        takesMessage: takesMessage(product!),
        image: await getSignedUrl(
          productStorage,
          new GetObjectCommand({
            Bucket: productImageBucket,
            Key: product!.image,
          }),
          { expiresIn: 3600 },
        ),
      },
      quantity,
      selected,
      message,
    })),
  );

  res.json(items);
}

export async function addCartItem(req: Request, res: Response) {
  const body = addCartItemSchema.safeParse(req.body);

  if (!body.success) {
    res.status(422).json({ message: "Send a valid productId and quantity." });
    return;
  }

  const { productId, quantity, message } = body.data;
  const item = await cartService.addToCart(
    res.locals["userId"],
    productId,
    quantity,
    message,
  );

  if (!item) {
    const product = await cartService.findProduct(productId);

    if (!product) {
      res.status(404).json({ message: "Product not found." });
      return;
    }

    res.status(409).json({
      message:
        product.stock <= 0
          ? "This product is sold out."
          : "There isn't enough stock to add that many.",
    });
    return;
  }

  res.json(item);
}

export async function updateCartItem(req: Request, res: Response) {
  const productId = parseProductId(req.params["productId"]);

  if (productId === null) {
    res.status(400).json({ message: "Invalid product ID." });
    return;
  }

  const body = updateCartItemSchema.safeParse(req.body);

  if (!body.success) {
    res.status(422).json({ message: "Check the quantity or selection." });
    return;
  }

  const { quantity, selected } = body.data;
  const changes = {
    ...(quantity !== undefined && { quantity }),
    ...(selected !== undefined && { selected }),
  };

  if (Object.keys(changes).length === 0) {
    res.status(422).json({ message: "Send a quantity or selected value." });
    return;
  }

  if (quantity !== undefined) {
    const product = await cartService.findProduct(productId);

    if (product && quantity > product.stock) {
      res.status(409).json({ message: "Not enough stock for that quantity." });
      return;
    }
  }

  const customer = await cartService.findCustomer(res.locals["userId"]);
  const item = customer
    ? await cartService.updateCartItem(customer.id, productId, changes)
    : null;

  if (!item) {
    res.status(404).json({ message: "Item not found in your cart." });
    return;
  }

  res.json({
    productId: item.productId,
    quantity: item.quantity,
    selected: item.selected,
  });
}

export async function removeCartItem(req: Request, res: Response) {
  const productId = parseProductId(req.params["productId"]);

  if (productId === null) {
    res.status(400).json({ message: "Invalid product ID." });
    return;
  }

  const customer = await cartService.findCustomer(res.locals["userId"]);
  const item = customer
    ? await cartService.removeCartItem(customer.id, productId)
    : null;

  if (!item) {
    res.status(404).json({ message: "Item not found in your cart." });
    return;
  }

  res.sendStatus(204);
}