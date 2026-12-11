import type { Request, Response } from "express";

import * as adminOrderService from "../services/admin-order.service.js";
import {
  orderIdParamSchema,
  orderRiderSchema,
  orderStatusSchema,
} from "../validators/admin-order.validator.js";

export async function getOrders(_req: Request, res: Response) {
  res.json(await adminOrderService.listOrders());
}

export async function updateOrderStatus(req: Request, res: Response) {
  const id = orderIdParamSchema.safeParse(req.params["id"]);

  if (!id.success) {
    res.status(404).json({ message: "Order not found." });
    return;
  }

  const body = orderStatusSchema.safeParse(req.body);

  if (!body.success) {
    res.status(422).json({
      message: 'Send { "status": "Baking" }, or another order status.',
    });
    return;
  }

  try {
    res.json(
      await adminOrderService.updateOrderStatus(id.data, body.data.status, {
        // Marked delivered by the shop, not by the rider at the door
        deliveredById: res.locals["userId"],
      }),
    );
  } catch (error) {
    if (error instanceof adminOrderService.AdminOrderError) {
      res.status(error.status).json({ message: error.message });
      return;
    }
    throw error;
  }
}

export async function assignRider(req: Request, res: Response) {
  const body = orderRiderSchema.safeParse(req.body);

  if (!body.success) {
    res.status(422).json({
      message:
        'Send { "ids": [1, 2], "riderId": "..." }, or riderId null to take the rider off.',
    });
    return;
  }

  try {
    res.json(
      await adminOrderService.assignRider(body.data.ids, body.data.riderId),
    );
  } catch (error) {
    if (error instanceof adminOrderService.AdminOrderError) {
      res.status(error.status).json({ message: error.message });
      return;
    }
    throw error;
  }
}
