import type { Request, Response } from "express";

import * as adminOrderService from "../services/admin-order.service.js";
import {
  orderIdParamSchema,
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
    res.status(422).json({ message: 'Send { "status": "Done" }.' });
    return;
  }

  try {
    res.json(await adminOrderService.markOrderDone(id.data));
  } catch (error) {
    if (error instanceof adminOrderService.AdminOrderError) {
      res.status(error.status).json({ message: error.message });
      return;
    }
    throw error;
  }
}