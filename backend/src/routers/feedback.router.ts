import { Router, type ErrorRequestHandler } from "express";

import { sendFeedback } from "../controllers/feedback.controller.js";

export const feedbackRouter: Router = Router();

feedbackRouter.post("/", sendFeedback);

const handleFeedbackError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const message = "Could not send your feedback. Try again.";
  console.error(message, error);
  res.status(500).json({ message });
};

feedbackRouter.use(handleFeedbackError);
