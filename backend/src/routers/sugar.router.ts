import { Router, type ErrorRequestHandler } from "express";

import {
  chatWithSugar,
  getPhotosLeft,
  resumeReply,
  stopSugarReply,
} from "../controllers/sugar.controller.js";

export const sugarRouter: Router = Router();

sugarRouter.post("/", chatWithSugar);
sugarRouter.get("/photos", getPhotosLeft);
sugarRouter.get("/replies/:replyId", resumeReply);
sugarRouter.delete("/replies/:replyId", stopSugarReply);

const handleSugarError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  console.error("Sugar could not answer.", error);
  res.status(500).json({ message: "Sugar could not answer right now." });
};

sugarRouter.use(handleSugarError);