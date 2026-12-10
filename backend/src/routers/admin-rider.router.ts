import { Router, type ErrorRequestHandler } from "express";

import {
  addRider,
  getRiders,
  removeRider,
} from "../controllers/admin-rider.controller.js";
import { requireRole } from "../middlewares/require-role.js";

export const adminRiderRouter: Router = Router();

adminRiderRouter.use(requireRole("ADMIN"));

adminRiderRouter.get("/", getRiders);
adminRiderRouter.post("/", addRider);
adminRiderRouter.delete("/:userId", removeRider);

const handleAdminRiderError: ErrorRequestHandler = (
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
    req.method === "GET" ? "Could not load riders." : "Could not update riders.";

  console.error(message, error);
  res.status(500).json({ message });
};

adminRiderRouter.use(handleAdminRiderError);
