import { Router, type ErrorRequestHandler } from "express";

import {
  addPromo,
  editPromo,
  getPromos,
  removePromo,
  setPromoActive,
} from "../controllers/promo.controller.js";
import { requireRole } from "../middlewares/require-role.js";

export const adminPromoRouter: Router = Router();

adminPromoRouter.use(requireRole("ADMIN"));

adminPromoRouter.get("/", getPromos);
adminPromoRouter.post("/", addPromo);
adminPromoRouter.put("/:id", editPromo);
adminPromoRouter.patch("/:id/active", setPromoActive);
adminPromoRouter.delete("/:id", removePromo);

const handleAdminPromoError: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const message =
    req.method === "GET"
      ? "Could not load promos."
      : "Could not save the promo changes.";
  console.error(message, error);
  res.status(500).json({ message });
};

adminPromoRouter.use(handleAdminPromoError);
