import { Router, type ErrorRequestHandler } from "express";
import multer from "multer";

import {
  createProduct,
  deleteProduct,
  listProducts,
  restockProduct,
  updateParStock,
} from "../controllers/product.controller.js";
import { requireAdmin } from "../middlewares/require-admin.js";

export const productRouter: Router = Router();

const readProductForm = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 1,
    fields: 7,
    fileSize: 5 * 1024 * 1024,
    fieldSize: 8 * 1024,
  },
}).single("image");

productRouter.get("/", listProducts);

productRouter.post(
  "/",
  requireAdmin,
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

      if (
        error instanceof multer.MulterError &&
        error.code === "LIMIT_FILE_SIZE"
      ) {
        res
          .status(413)
          .json({ message: "Choose an image smaller than 5 MiB." });
        return;
      }

      res.status(400).json({
        message: "Send seven text fields and one file with the field name image.",
      });
    });
  },
  createProduct,
);

// productRouter.patch("/:id", requireAdmin, updateProduct);

productRouter.delete("/:id", requireAdmin, deleteProduct);

productRouter.post("/:id/restock", requireAdmin, restockProduct);

productRouter.patch("/:id/par-stock", requireAdmin, updateParStock);

const handleProductError: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const message =
    req.method === "GET"
      ? "Could not load products."
      : "Could not save the product changes.";

  console.error(message, error);
  res.status(500).json({ message });
};

productRouter.use(handleProductError);
