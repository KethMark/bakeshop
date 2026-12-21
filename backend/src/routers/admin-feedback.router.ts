import { Router, type ErrorRequestHandler } from "express";

import { getFeedback } from "../controllers/feedback.controller.js";
import { requireRole } from "../middlewares/require-role.js";

export const adminFeedbackRouter: Router = Router();

adminFeedbackRouter.use(requireRole("ADMIN"));

adminFeedbackRouter.get("/", getFeedback);

const handleAdminFeedbackError: ErrorRequestHandler = (
  error,
  _req,
  res,
  next,
) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const message = "Could not load feedback.";
  console.error(message, error);
  res.status(500).json({ message });
};

adminFeedbackRouter.use(handleAdminFeedbackError);
