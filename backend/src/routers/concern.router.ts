import { Router, type ErrorRequestHandler } from "express";
import multer from "multer";

import { sendConcern } from "../controllers/concern.controller.js";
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

const handleConcernError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  console.error("Could not send the concern.", error);
  res.status(500).json({ message: "Could not send your message. Try again." });
};

concernRouter.use(handleConcernError);
