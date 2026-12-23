import { Router, type ErrorRequestHandler } from "express";

import { getShowingPromos } from "../controllers/promo.controller.js";

export const promoRouter: Router = Router();

promoRouter.get("/", getShowingPromos);

const handlePromoError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const message = "Could not load promos.";
  console.error(message, error);
  res.status(500).json({ message });
};

promoRouter.use(handlePromoError);
