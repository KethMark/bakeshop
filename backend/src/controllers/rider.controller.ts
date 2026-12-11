import type { Request, Response } from "express";

import { AdminOrderError } from "../services/admin-order.service.js";
import * as riderService from "../services/rider.service.js";
import { orderIdParamSchema } from "../validators/admin-order.validator.js";
import {
  riderDayQuerySchema,
  riderDeliveredSchema,
  riderLocationSchema,
  riderStartSchema,
} from "../validators/rider.validator.js";

export async function getMyDeliveries(_req: Request, res: Response) {
  res.json(await riderService.listMyDeliveries(res.locals["userId"]));
}

// The Done tab: what the rider delivered on one day
export async function getMyDay(req: Request, res: Response) {
  const query = riderDayQuerySchema.safeParse(req.query);

  if (!query.success) {
    res.status(422).json({ message: "Use ?date=YYYY-MM-DD." });
    return;
  }

  res.json(await riderService.listRiderDay(res.locals["userId"], query.data.date));
}

export async function startDeliveries(req: Request, res: Response) {
  const body = riderStartSchema.safeParse(req.body);

  if (!body.success) {
    res.status(422).json({ message: "Send { ids: [...] } with 1 to 12 orders." });
    return;
  }

  try {
    res.json(await riderService.startDeliveries(res.locals["userId"], body.data.ids));
  } catch (error) {
    // An order may have been changed by an admin in the meantime
    if (
      error instanceof riderService.RiderError ||
      error instanceof AdminOrderError
    ) {
      res.status(error.status).json({ message: error.message });
      return;
    }
    throw error;
  }
}

export async function markDelivered(req: Request, res: Response) {
  const id = orderIdParamSchema.safeParse(req.params["id"]);

  if (!id.success) {
    res.status(404).json({ message: "Order not found." });
    return;
  }

  const body = riderDeliveredSchema.safeParse(req.body);

  if (!body.success) {
    res.status(422).json({
      message: "Send { latitude, longitude, accuracy } from the phone's GPS.",
    });
    return;
  }

  try {
    res.json(
      await riderService.markDelivered(res.locals["userId"], id.data, body.data),
    );
  } catch (error) {
    if (
      error instanceof riderService.RiderError ||
      error instanceof AdminOrderError
    ) {
      res.status(error.status).json({ message: error.message });
      return;
    }
    throw error;
  }
}

export async function saveLocation(req: Request, res: Response) {
  const body = riderLocationSchema.safeParse(req.body);

  if (!body.success) {
    res.status(422).json({ message: "Send { latitude, longitude }." });
    return;
  }

  try {
    await riderService.saveLocation(res.locals["userId"], body.data);
    res.sendStatus(204);
  } catch (error) {
    if (error instanceof riderService.RiderError) {
      res.status(error.status).json({ message: error.message });
      return;
    }
    throw error;
  }
}
