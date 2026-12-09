import { Router, type ErrorRequestHandler } from "express";

import {
  getCustomer,
  getCustomers,
} from "../controllers/admin-customer.controller.js";
import { requireRole } from "../middlewares/require-role.js";

export const adminCustomerRouter: Router = Router();

adminCustomerRouter.use(requireRole("ADMIN"));

adminCustomerRouter.get("/", getCustomers);
adminCustomerRouter.get("/:id", getCustomer);

const handleAdminCustomerError: ErrorRequestHandler = (
  error,
  _req,
  res,
  next,
) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  console.error("Could not load customers.", error);
  res.status(500).json({ message: "Could not load customers." });
};

adminCustomerRouter.use(handleAdminCustomerError);