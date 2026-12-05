import { Router, type ErrorRequestHandler } from "express";

import {
  deleteMyReview,
  getMyReview,
  listReviews,
  saveMyReview,
} from "../controllers/review.controller.js";
import { requireAuth } from "../middlewares/require-auth.js";

// Mounted at /api/v1/products/:productId/reviews. mergeParams lets the
// handlers read :productId from the parent path.
export const reviewRouter: Router = Router({ mergeParams: true });

// Anyone can read reviews
reviewRouter.get("/", listReviews);

// Your own review needs a signed-in customer
reviewRouter.get("/mine", requireAuth, getMyReview);
reviewRouter.put("/mine", requireAuth, saveMyReview);
reviewRouter.delete("/mine", requireAuth, deleteMyReview);

const handleReviewError: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const message =
    req.method === "GET"
      ? "Could not load reviews."
      : "Could not save your review.";

  console.error(message, error);
  res.status(500).json({ message });
};

reviewRouter.use(handleReviewError);