import { Router, type ErrorRequestHandler } from "express";

import { getAdminOverview } from "../controllers/admin-overview.controller.js";
import { requireAdmin } from "../middlewares/require-admin.js";

export const adminOverviewRouter: Router = Router();

adminOverviewRouter.use(requireAdmin);

adminOverviewRouter.get("/", getAdminOverview);

const handleAdminOverviewError: ErrorRequestHandler = (
  error,
  _req,
  res,
  next,
) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  console.error("Could not load the overview.", error);
  res.status(500).json({ message: "Could not load the overview." });
};

adminOverviewRouter.use(handleAdminOverviewError);