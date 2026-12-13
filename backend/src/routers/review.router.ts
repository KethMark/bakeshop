import { Router, type ErrorRequestHandler } from "express";
import multer from "multer";

import {
  deleteMyReview,
  getMyReview,
  listReviews,
  saveMyReview,
} from "../controllers/review.controller.js";
import { multipartForm } from "../middlewares/multipart-form.js";
import { requireAuth } from "../middlewares/require-auth.js";
import { MAX_REVIEW_PHOTOS } from "../services/review.service.js";

// Mounted at /api/v1/products/:productId/reviews. mergeParams lets the
// handlers read :productId from the parent path.
export const reviewRouter: Router = Router({ mergeParams: true });

// The review form: rating, comment, the photos to keep and up to 3 new ones
const readReviewForm = multipartForm(
  multer({
    storage: multer.memoryStorage(),
    limits: {
      files: MAX_REVIEW_PHOTOS,
      fields: 2 + MAX_REVIEW_PHOTOS,
      fileSize: 5 * 1024 * 1024,
    },
  }).array("photos", MAX_REVIEW_PHOTOS),
  `Send the rating and comment, with up to ${MAX_REVIEW_PHOTOS} photos as photos.`,
);

// Anyone can read reviews
reviewRouter.get("/", listReviews);

// Your own review needs a signed-in customer
reviewRouter.get("/mine", requireAuth, getMyReview);
reviewRouter.put("/mine", requireAuth, readReviewForm, saveMyReview);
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