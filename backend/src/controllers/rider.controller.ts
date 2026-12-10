import type { Request, Response } from "express";

import { AdminOrderError } from "../services/admin-order.service.js";
import * as riderService from "../services/rider.service.js";
import { orderIdParamSchema } from "../validators/admin-order.validator.js";
import {
  riderLocationSchema,
  riderStatusSchema,
} from "../validators/rider.validator.js";

export async function getMyDeliveries(_req: Request, res: Response) {
  res.json(await riderService.listMyDeliveries(res.locals["userId"]));
}

export async function updateDeliveryStatus(req: Request, res: Response) {
  const id = orderIdParamSchema.safeParse(req.params["id"]);

  if (!id.success) {
    res.status(404).json({ message: "Order not found." });
    return;
  }

  const body = riderStatusSchema.safeParse(req.body);

  if (!body.success) {
    res.status(422).json({
      message: 'Send { "status": "Out for delivery" } or { "status": "Done" }.',
    });
    return;
  }

  try {
    res.json(
      await riderService.updateDeliveryStatus(
        res.locals["userId"],
        id.data,
        body.data.status,
      ),
    );
  } catch (error) {
    // The order may have been changed by an admin in the meantime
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
