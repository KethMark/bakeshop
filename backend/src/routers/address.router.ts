import { Router, type ErrorRequestHandler } from "express";

import {
  addAddress,
  editAddress,
  getAddresses,
  removeAddress,
} from "../controllers/address.controller.js";
import { requireAuth } from "../middlewares/require-auth.js";

export const addressRouter: Router = Router();

addressRouter.use(requireAuth);

addressRouter.get("/", getAddresses);
addressRouter.post("/", addAddress);
addressRouter.put("/:id", editAddress);
addressRouter.delete("/:id", removeAddress);

const handleAddressError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  console.error("Address request failed", error);
  res.status(500).json({ message: "Something went wrong with your address." });
};

addressRouter.use(handleAddressError);