import { Router, type ErrorRequestHandler } from "express";

import {
  blockCustomer,
  getCustomer,
  getCustomers,
  removeReview,
  unblockCustomer,
} from "../controllers/admin-customer.controller.js";
import { requireRole } from "../middlewares/require-role.js";

export const adminCustomerRouter: Router = Router();

adminCustomerRouter.use(requireRole("ADMIN"));

adminCustomerRouter.get("/", getCustomers);
adminCustomerRouter.get("/:id", getCustomer);
adminCustomerRouter.post("/:id/block", blockCustomer);
adminCustomerRouter.delete("/:id/block", unblockCustomer);
adminCustomerRouter.delete("/:id/reviews/:reviewId", removeReview);
adminCustomerRouter.delete("/:id/reviews/:reviewId/photos/:index", removeReview);

const handleAdminCustomerError: ErrorRequestHandler = (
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
      ? "Could not load customers."
      : "Could not save the change.";

  console.error(message, error);
  res.status(500).json({ message });
};

adminCustomerRouter.use(handleAdminCustomerError);