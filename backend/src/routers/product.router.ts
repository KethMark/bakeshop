import { Router, type ErrorRequestHandler } from "express";
import multer from "multer";

import {
  aiSearch,
  createProduct,
  deleteProduct,
  listProducts,
  restockProduct,
  updateParStock,
  updateProduct,
} from "../controllers/product.controller.js";
import { limitSugar } from "../middlewares/sugar-rate-limit.js";
import { multipartForm } from "../middlewares/multipart-form.js";
import { requireRole } from "../middlewares/require-role.js";

export const productRouter: Router = Router();

const readProductForm = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 1,
    // name, category, price, sold, stock, parStock, description, allergens,
    // dietTags and takesMessage
    fields: 10,
    fileSize: 5 * 1024 * 1024,
    fieldSize: 8 * 1024,
  },
}).single("image");

productRouter.get("/", listProducts);

productRouter.post("/ai-search", limitSugar, aiSearch);

// The image file is required when creating and optional when editing; the
// controllers check that.
productRouter.post(
  "/",
  requireRole("ADMIN"),
  multipartForm(
    readProductForm,
    "Send the product's text fields and one file with the field name image.",
  ),
  createProduct,
);

productRouter.patch(
  "/:id",
  requireRole("ADMIN"),
  multipartForm(
    readProductForm,
    "Send name, category, price and description, and optionally one file with the field name image.",
  ),
  updateProduct,
);

productRouter.delete("/:id", requireRole("ADMIN"), deleteProduct);

productRouter.post("/:id/restock", requireRole("ADMIN"), restockProduct);

productRouter.patch("/:id/par-stock", requireRole("ADMIN"), updateParStock);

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
