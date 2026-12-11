import { Router, type ErrorRequestHandler } from "express";

import {
  getMyDay,
  getMyDeliveries,
  markDelivered,
  saveLocation,
  startDeliveries,
} from "../controllers/rider.controller.js";
import { requireRole } from "../middlewares/require-role.js";

export const riderRouter: Router = Router();

riderRouter.use(requireRole("RIDER"));

riderRouter.get("/orders", getMyDeliveries);
riderRouter.get("/orders/done", getMyDay);
// Start a trip with one or more orders
riderRouter.post("/orders/start", startDeliveries);
riderRouter.post("/orders/:id/delivered", markDelivered);
riderRouter.put("/location", saveLocation);

const handleRiderError: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const message =
    req.method === "GET"
      ? "Could not load your deliveries."
      : req.path === "/location"
        ? "Could not share your location."
        : "Could not update the order.";

  console.error(message, error);
  res.status(500).json({ message });
};

riderRouter.use(handleRiderError);
