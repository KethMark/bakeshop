import { Router, type ErrorRequestHandler } from "express";

import {
  getConcerns,
  setConcernStatus,
} from "../controllers/concern.controller.js";
import { requireRole } from "../middlewares/require-role.js";

export const adminConcernRouter: Router = Router();

adminConcernRouter.use(requireRole("ADMIN"));

adminConcernRouter.get("/", getConcerns);
adminConcernRouter.patch("/:id", setConcernStatus);

const handleAdminConcernError: ErrorRequestHandler = (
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
      ? "Could not load concerns."
      : "Could not update the concern.";

  console.error(message, error);
  res.status(500).json({ message });
};

adminConcernRouter.use(handleAdminConcernError);
