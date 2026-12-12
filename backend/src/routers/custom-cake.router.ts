import { Router, type ErrorRequestHandler } from "express";
import multer from "multer";

import {
  acceptCakePrice,
  cancelCakeRequest,
  getCakeOptions,
  getMyCakeRequest,
  getMyCakeRequests,
  readCakePhoto,
  sendCakeRequest,
} from "../controllers/custom-cake.controller.js";
import { multipartForm } from "../middlewares/multipart-form.js";
import { requireAuth } from "../middlewares/require-auth.js";

export const customCakeRouter: Router = Router();

const readPhoto = multer({
  storage: multer.memoryStorage(),
  limits: { files: 1, fields: 0, fileSize: 5 * 1024 * 1024 },
}).single("image");

// The price list is public so the page can show it before sign-in
customCakeRouter.get("/options", getCakeOptions);

customCakeRouter.use(requireAuth);

customCakeRouter.post(
  "/photo",
  multipartForm(readPhoto, "Send one photo with the field name image."),
  readCakePhoto,
);
customCakeRouter.get("/", getMyCakeRequests);
customCakeRouter.post("/", sendCakeRequest);
customCakeRouter.get("/:code", getMyCakeRequest);
customCakeRouter.post("/:code/accept", acceptCakePrice);
customCakeRouter.post("/:code/cancel", cancelCakeRequest);

const handleCustomCakeError: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const message =
    req.path === "/photo"
      ? "Sugar couldn't read the photo. Fill in the details instead."
      : req.method === "GET"
        ? "Could not load your custom cake requests."
        : "Could not update your custom cake request.";

  console.error(message, error);
  res.status(500).json({ message });
};

customCakeRouter.use(handleCustomCakeError);
