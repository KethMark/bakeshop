import { Router, type ErrorRequestHandler } from "express";

import {
  getOrders,
  updateOrderStatus,
} from "../controllers/admin-order.controller.js";
import { requireAdmin } from "../middlewares/require-admin.js";

export const adminOrderRouter: Router = Router();

adminOrderRouter.use(requireAdmin);

adminOrderRouter.get("/", getOrders);
adminOrderRouter.patch("/:id/status", updateOrderStatus);

const handleAdminOrderError: ErrorRequestHandler = (
  error,
  req,
  res,
  next,
) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const message =
    req.method === "GET"
      ? "Could not load orders."
      : "Could not update the order.";

  console.error(message, error);
  res.status(500).json({ message });
};

adminOrderRouter.use(handleAdminOrderError);