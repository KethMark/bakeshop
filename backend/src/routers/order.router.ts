import { Router, type ErrorRequestHandler } from "express";

import { placeOrder, getMyOrders } from "../controllers/order.controller.js";
import { requireAuth } from "../middlewares/require-auth.js";

export const orderRouter: Router = Router();

orderRouter.use(requireAuth);

orderRouter.post("/", placeOrder);
orderRouter.get("/mine", getMyOrders); 

const handleOrderError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  console.error("Order request failed", error);
  res.status(500).json({ message: "Something went wrong with your order." });
};

orderRouter.use(handleOrderError);
