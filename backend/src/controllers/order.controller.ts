import type { Request, Response } from "express";

import * as orderService from "../services/order.service.js";
import { onlinePaymentsOn } from "../services/payment.service.js";
import { orderIdParamSchema } from "../validators/admin-order.validator.js";
import { placeOrderSchema } from "../validators/order.validator.js";

export async function placeOrder(req: Request, res: Response) {
  const body = placeOrderSchema.safeParse(req.body);

  // GCash and card need the shop's PayMongo key
  if (
    !body.success ||
    (body.data.paymentMethod !== "cod" && !onlinePaymentsOn())
  ) {
    res
      .status(422)
      .json({ message: "Check your items, address, and payment method." });
    return;
  }

  const { items, addressId, paymentMethod, total } = body.data;

  try {
    const order = await orderService.placeOrder(
      res.locals["userId"],
      items,
      addressId,
      paymentMethod,
      total,
    );
    res.status(201).json(order);
  } catch (error) {
    if (error instanceof orderService.OrderError) {
      res.status(error.status).json({ message: error.message });
      return;
    }
    throw error;
  }
}

export async function getMyOrders(_req: Request, res: Response) {
  res.json(await orderService.listMyOrders(res.locals["userId"]));
}
export async function cancelMyOrder(req: Request, res: Response) {
  const id = orderIdParamSchema.safeParse(req.params["id"]);

  if (!id.success) {
    res.status(404).json({ message: "Order not found." });
    return;
  }

  try {
    res.json(await orderService.cancelMyOrder(res.locals["userId"], id.data));
  } catch (error) {
    if (error instanceof orderService.OrderError) {
      res.status(error.status).json({ message: error.message });
      return;
    }
    throw error;
  }
}
