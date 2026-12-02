import { Router, type ErrorRequestHandler } from "express";

import {
  addCartItem,
  getCart,
  removeCartItem,
  updateCartItem,
} from "../controllers/cart.controller.js";
import { requireAuth } from "../middlewares/require-auth.js";

export const cartRouter: Router = Router();

cartRouter.use(requireAuth); 

cartRouter.get("/", getCart);
cartRouter.post("/items", addCartItem);
cartRouter.patch("/items/:productId", updateCartItem);
cartRouter.delete("/items/:productId", removeCartItem);

const handleCartError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  console.error("Cart request failed", error);
  res.status(500).json({ message: "Something went wrong with your cart." });
};

cartRouter.use(handleCartError);