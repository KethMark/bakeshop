import type { Request, Response } from "express";

import * as reviewService from "../services/review.service.js";
import {
  productIdParamSchema,
  reviewListQuerySchema,
  reviewSchema,
} from "../validators/review.validator.js";

// Returns the product id, or answers 404 and returns null
function readProductId(req: Request, res: Response) {
  const id = productIdParamSchema.safeParse(req.params["productId"]);

  if (!id.success) {
    res.status(404).json({ message: "Product not found." });
    return null;
  }
  return id.data;
}

function sendReviewError(res: Response, error: unknown) {
  if (error instanceof reviewService.ReviewError) {
    res.status(error.status).json({ message: error.message });
    return true;
  }
  return false;
}

export async function listReviews(req: Request, res: Response) {
  const productId = readProductId(req, res);
  if (productId === null) return;

  const query = reviewListQuerySchema.safeParse(req.query);

  if (!query.success) {
    res.status(422).json({ message: "Use the nextCursor from the last page." });
    return;
  }

  try {
    res.json(await reviewService.listReviews(productId, query.data.cursor));
  } catch (error) {
    if (!sendReviewError(res, error)) throw error;
  }
}

export async function getMyReview(req: Request, res: Response) {
  const productId = readProductId(req, res);
  if (productId === null) return;

  try {
    res.json(await reviewService.getMyReview(res.locals["userId"], productId));
  } catch (error) {
    if (!sendReviewError(res, error)) throw error;
  }
}

export async function saveMyReview(req: Request, res: Response) {
  const productId = readProductId(req, res);
  if (productId === null) return;

  const body = reviewSchema.safeParse(req.body);

  if (!body.success) {
    res.status(422).json({
      message: "Pick 1 to 5 stars. Comments can be up to 200 characters.",
    });
    return;
  }

  // The new photos multer read from the form
  const photos = ((req.files ?? []) as Express.Multer.File[]).map(
    (file) => file.buffer,
  );

  try {
    res.json(
      await reviewService.saveMyReview(
        res.locals["userId"],
        productId,
        body.data,
        photos,
      ),
    );
  } catch (error) {
    if (!sendReviewError(res, error)) throw error;
  }
}

export async function deleteMyReview(req: Request, res: Response) {
  const productId = readProductId(req, res);
  if (productId === null) return;

  try {
    await reviewService.deleteMyReview(res.locals["userId"], productId);
    res.status(204).end();
  } catch (error) {
    if (!sendReviewError(res, error)) throw error;
  }
}
