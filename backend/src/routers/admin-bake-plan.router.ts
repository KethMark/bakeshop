import { Router, type ErrorRequestHandler } from "express";

import { getAdminBakePlan } from "../controllers/admin-bake-plan.controller.js";
import { requireRole } from "../middlewares/require-role.js";

export const adminBakePlanRouter: Router = Router();

adminBakePlanRouter.use(requireRole("ADMIN"));

adminBakePlanRouter.get("/", getAdminBakePlan);

const handleAdminBakePlanError: ErrorRequestHandler = (
  error,
  _req,
  res,
  next,
) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  console.error("Could not load the bake plan.", error);
  res.status(500).json({ message: "Could not load the bake plan." });
};

adminBakePlanRouter.use(handleAdminBakePlanError);
