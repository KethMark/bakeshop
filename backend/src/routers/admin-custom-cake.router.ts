import { Router, type ErrorRequestHandler } from "express";

import {
  declineCakeRequest,
  getCakeRequests,
  sendCakePrice,
} from "../controllers/custom-cake.controller.js";
import { requireRole } from "../middlewares/require-role.js";

export const adminCustomCakeRouter: Router = Router();

adminCustomCakeRouter.use(requireRole("ADMIN"));

adminCustomCakeRouter.get("/", getCakeRequests);
adminCustomCakeRouter.post("/:code/price", sendCakePrice);
adminCustomCakeRouter.post("/:code/decline", declineCakeRequest);

const handleAdminCustomCakeError: ErrorRequestHandler = (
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
      ? "Could not load custom cake requests."
      : "Could not update the custom cake request.";

  console.error(message, error);
  res.status(500).json({ message });
};

adminCustomCakeRouter.use(handleAdminCustomCakeError);
