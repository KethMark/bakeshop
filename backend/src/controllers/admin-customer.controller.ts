import type { Request, Response } from "express";
import { z } from "zod";

import * as adminCustomerService from "../services/admin-customer.service.js";
import * as reviewService from "../services/review.service.js";

// Customers are identified by their account (user) id
const customerIdSchema = z.string().trim().min(1).max(100);

const BLOCK_REASONS = [
  "Fake orders",
  "Offensive behaviour",
  "Misusing Sugar",
  "Other",
] as const;

const blockSchema = z.strictObject({
  reason: z.enum(BLOCK_REASONS),
  note: z
    .string()
    .trim()
    .max(300)
    .nullish()
    .transform((note) => note || null),
});

const reviewParamsSchema = z.object({
  id: customerIdSchema,
  reviewId: z.coerce.number().int().positive().max(2147483647),
  index: z.coerce.number().int().min(0).max(20).optional(),
});

function sendError(res: Response, error: unknown) {
  if (
    error instanceof adminCustomerService.AdminCustomerError ||
    error instanceof reviewService.ReviewError
  ) {
    res.status(error.status).json({ message: error.message });
    return true;
  }
  return false;
}

export async function getCustomers(_req: Request, res: Response) {
  res.json(await adminCustomerService.listCustomers());
}

export async function getCustomer(req: Request, res: Response) {
  const id = customerIdSchema.safeParse(req.params["id"]);

  if (!id.success) {
    res.status(404).json({ message: "Customer not found." });
    return;
  }

  try {
    res.json(await adminCustomerService.getCustomer(id.data));
  } catch (error) {
    if (!sendError(res, error)) throw error;
  }
}

export async function blockCustomer(req: Request, res: Response) {
  const id = customerIdSchema.safeParse(req.params["id"]);
  if (!id.success) {
    res.status(404).json({ message: "Customer not found." });
    return;
  }

  const body = blockSchema.safeParse(req.body);
  if (!body.success) {
    res.status(422).json({
      message: "Pick a reason. Notes can be up to 300 characters.",
    });
    return;
  }

  try {
    await adminCustomerService.blockCustomer(id.data, {
      ...body.data,
      blockedById: res.locals["userId"],
    });
    res.status(204).end();
  } catch (error) {
    if (!sendError(res, error)) throw error;
  }
}

export async function unblockCustomer(req: Request, res: Response) {
  const id = customerIdSchema.safeParse(req.params["id"]);
  if (!id.success) {
    res.status(404).json({ message: "Customer not found." });
    return;
  }

  await adminCustomerService.unblockCustomer(id.data);
  res.status(204).end();
}

// Removes a review with all its photos, or (with :index) just one photo
export async function removeReview(req: Request, res: Response) {
  const params = reviewParamsSchema.safeParse(req.params);
  if (!params.success) {
    res.status(404).json({ message: "Review not found." });
    return;
  }

  const { id, reviewId, index } = params.data;
  try {
    if (index === undefined) {
      await reviewService.removeReview(id, reviewId);
    } else {
      await reviewService.removeReviewPhoto(id, reviewId, index);
    }
    res.status(204).end();
  } catch (error) {
    if (!sendError(res, error)) throw error;
  }
}