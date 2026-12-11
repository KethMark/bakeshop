import { Router, type ErrorRequestHandler } from "express";

import {
  getAdminWeeklyReport,
  updatePlanStep,
} from "../controllers/admin-weekly-report.controller.js";
import { requireRole } from "../middlewares/require-role.js";

export const adminWeeklyReportRouter: Router = Router();

adminWeeklyReportRouter.use(requireRole("ADMIN"));

adminWeeklyReportRouter.get("/", getAdminWeeklyReport);
adminWeeklyReportRouter.put("/:week/steps/:step", updatePlanStep);

const handleAdminWeeklyReportError: ErrorRequestHandler = (
  error,
  _req,
  res,
  next,
) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  console.error("Could not load the weekly report.", error);
  res.status(500).json({ message: "Could not load the weekly report." });
};

adminWeeklyReportRouter.use(handleAdminWeeklyReportError);
