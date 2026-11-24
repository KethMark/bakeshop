import { Router, type ErrorRequestHandler } from "express";
import multer from "multer";

import { createProduct } from "../controllers/product.controller.js";

export const productRouter: Router = Router();

const readProductForm = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 1,
    fields: 6,
    fileSize: 5 * 1024 * 1024,
    fieldSize: 8 * 1024,
  },
}).single("image");

productRouter.post(
  "/",
  (req, res, next) => {
    if (!req.is("multipart/form-data")) {
      res.status(415).json({ message: "Use multipart/form-data." });
      return;
    }

    readProductForm(req, res, (error: unknown) => {
      if (!error) {
        next();
        return;
      }

      if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
        res.status(413).json({ message: "Choose an image smaller than 5 MiB." });
        return;
      }

      res.status(400).json({
        message: "Send six text fields and one file with the field name image.",
      });
    });
  },
  createProduct,
);

const handleProductError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  console.error("Product creation failed", error);
  res.status(500).json({ message: "Could not save the product." });
};

productRouter.use(handleProductError);