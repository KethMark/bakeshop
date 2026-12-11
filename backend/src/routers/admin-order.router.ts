import { Router, type ErrorRequestHandler } from "express";

import {
  assignRider,
  getOrders,
  updateOrderStatus,
} from "../controllers/admin-order.controller.js";
import { requireRole } from "../middlewares/require-role.js";

export const adminOrderRouter: Router = Router();

adminOrderRouter.use(requireRole("ADMIN"));

adminOrderRouter.get("/", getOrders);
adminOrderRouter.patch("/:id/status", updateOrderStatus);
// One or more orders at once
adminOrderRouter.patch("/rider", assignRider);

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