import type { Request, Response } from "express";

import { clearProductList } from "../services/product-cache.service.js";
import * as promoService from "../services/promo.service.js";
import {
  promoActiveSchema,
  promoSchema,
} from "../validators/promo.validator.js";

export async function getShowingPromos(_req: Request, res: Response) {
  res.json(await promoService.listShowingPromos());
}

export async function getPromos(_req: Request, res: Response) {
  res.json(await promoService.listPromos());
}

// The promo form's fields, or null once the problems were sent back
async function readPromo(req: Request, res: Response) {
  const fields = promoSchema.safeParse(req.body);

  if (!fields.success) {
    res.status(422).json({
      message: "Check the promo fields.",
      errors: fields.error.issues.map(({ path, message }) => ({
        field: path.join("."),
        message,
      })),
    });
    return null;
  }

  if (!(await promoService.promoProductFits(fields.data))) {
    res.status(422).json({
      field: "productId",
      message: fields.data.category
        ? "Pick a treat from that category."
        : "That product isn't on the menu anymore. Pick another.",
    });
    return null;
  }

  return fields.data;
}

function parsePromoId(value: unknown) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
}

export async function addPromo(req: Request, res: Response) {
  const input = await readPromo(req, res);
  if (!input) return;

  const promo = await promoService.createPromo(input);
  await clearProductList();
  res.status(201).json(promo);
}

export async function editPromo(req: Request, res: Response) {
  const input = await readPromo(req, res);
  if (!input) return;

  const id = parsePromoId(req.params["id"]);
  const promo = id && (await promoService.updatePromo(id, input));

  if (!promo) {
    res.status(404).json({ message: "Promo not found." });
    return;
  }
  await clearProductList();
  res.json(promo);
}

// Turns a promo on or off
export async function setPromoActive(req: Request, res: Response) {
  const body = promoActiveSchema.safeParse(req.body);

  if (!body.success) {
    res.status(422).json({ message: "Send active as true or false." });
    return;
  }

  const id = parsePromoId(req.params["id"]);
  const promo = id && (await promoService.updatePromo(id, body.data));

  if (!promo) {
    res.status(404).json({ message: "Promo not found." });
    return;
  }
  await clearProductList();
  res.json(promo);
}

export async function removePromo(req: Request, res: Response) {
  const id = parsePromoId(req.params["id"]);

  if (!id || !(await promoService.deletePromo(id))) {
    res.status(404).json({ message: "Promo not found." });
    return;
  }
  await clearProductList();
  res.sendStatus(204);
}
