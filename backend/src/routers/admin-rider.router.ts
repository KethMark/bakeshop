import { Router, type ErrorRequestHandler } from "express";
import multer from "multer";

import {
  addRider,
  getRider,
  getRiderDay,
  getRiders,
  getRiderTrail,
  getSettings,
  readRiderId,
  removeRider,
  updateRider,
  updateSettings,
} from "../controllers/admin-rider.controller.js";
import { multipartForm } from "../middlewares/multipart-form.js";
import { requireRole } from "../middlewares/require-role.js";

export const adminRiderRouter: Router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 3, fields: 25, fileSize: 5 * 1024 * 1024, fieldSize: 1024 },
});

// The Add rider and Edit details form: text fields plus up to three ID photos
const riderForm = multipartForm(
  upload.fields([
    { name: "licenseFront", maxCount: 1 },
    { name: "licenseBack", maxCount: 1 },
    { name: "secondId", maxCount: 1 },
  ]),
  "Send the rider's details, with the ID photos as licenseFront, licenseBack and secondId.",
);

adminRiderRouter.use(requireRole("ADMIN"));

adminRiderRouter.get("/", getRiders);
adminRiderRouter.post("/", riderForm, addRider);
// Reads an ID photo to fill the form; the photo isn't kept
adminRiderRouter.post(
  "/read-id",
  multipartForm(upload.single("image"), "Send one photo with the field name image."),
  readRiderId,
);
// The drop-off range. Before "/:userId" so "settings" isn't taken for an id.
adminRiderRouter.get("/settings", getSettings);
adminRiderRouter.put("/settings", updateSettings);
adminRiderRouter.get("/:userId", getRider);
adminRiderRouter.put("/:userId", riderForm, updateRider);
adminRiderRouter.get("/:userId/deliveries", getRiderDay);
adminRiderRouter.get("/:userId/trail", getRiderTrail);
adminRiderRouter.delete("/:userId", removeRider);

const handleAdminRiderError: ErrorRequestHandler = (
  error,
  req,
  res,
  next,
) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const message =
    req.path === "/read-id"
      ? "Could not read the ID. Type the details in instead."
      : req.method === "GET"
        ? "Could not load riders."
        : "Could not update riders.";

  console.error(message, error);
  res.status(500).json({ message });
};

adminRiderRouter.use(handleAdminRiderError);
