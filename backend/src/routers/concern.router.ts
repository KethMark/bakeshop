import { Router, type ErrorRequestHandler } from "express";
import multer from "multer";

import {
  getMyConcerns,
  sendConcern,
  sendFollowUp,
} from "../controllers/concern.controller.js";
import { multipartForm } from "../middlewares/multipart-form.js";
import { requireAuth } from "../middlewares/require-auth.js";

export const concernRouter: Router = Router();

// The contact form: topic, order, review, message, source and one photo
const readConcernForm = multipartForm(
  multer({
    storage: multer.memoryStorage(),
    limits: { files: 1, fields: 5, fileSize: 5 * 1024 * 1024 },
  }).single("photo"),
  "Send the topic and message, with up to 1 photo as photo.",
);

concernRouter.post("/", requireAuth, readConcernForm, sendConcern);
concernRouter.get("/mine", requireAuth, getMyConcerns);
concernRouter.post("/:id/follow-ups", requireAuth, sendFollowUp);

const handleConcernError: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const message =
    req.method === "GET"
      ? "Could not load your messages."
      : "Could not send your message. Try again.";
  console.error(message, error);
  res.status(500).json({ message });
};

concernRouter.use(handleConcernError);
