import type { Request, Response } from "express";

import * as riderService from "../services/rider.service.js";
import {
  dropOffRangeSchema,
  riderDayQuerySchema,
  riderEmailSchema,
  riderIdSchema,
  riderProfileSchema,
} from "../validators/rider.validator.js";

// Sends a RiderError as { message, field }, and rethrows anything else
function sendRiderError(res: Response, error: unknown) {
  if (!(error instanceof riderService.RiderError)) throw error;
  res.status(error.status).json({ message: error.message, field: error.field });
}

// The photos multer read from the Add rider or Edit details form
function idPhotos(req: Request): riderService.RiderIdPhotos {
  const files = (req.files ?? {}) as Record<string, Express.Multer.File[]>;

  return Object.fromEntries(
    (["licenseFront", "licenseBack", "secondId"] as const).flatMap((name) => {
      const bytes = files[name]?.[0]?.buffer;
      return bytes?.length ? [[name, bytes]] : [];
    }),
  );
}

// The form's text fields, or a 422 in the same shape the product form uses
function profileFields(req: Request, res: Response) {
  const { email: _email, ...body } = req.body ?? {};
  const fields = riderProfileSchema.safeParse(body);

  if (!fields.success) {
    res.status(422).json({
      message: "Check the rider's details.",
      errors: fields.error.issues.map(({ path, message }) => ({
        field: path.join("."),
        message,
      })),
    });
    return null;
  }
  return fields.data;
}

export async function getRiders(_req: Request, res: Response) {
  res.json(await riderService.listRiders());
}

export async function readRiderId(req: Request, res: Response) {
  if (!req.file?.size) {
    res.status(422).json({ field: "image", message: "Choose a photo of the ID." });
    return;
  }

  try {
    res.json(await riderService.readRiderId(req.file.buffer));
  } catch (error) {
    sendRiderError(res, error);
  }
}

export async function addRider(req: Request, res: Response) {
  const email = riderEmailSchema.safeParse({ email: req.body?.email });

  if (!email.success) {
    res.status(422).json({
      field: "email",
      message: "Enter the rider's Google email.",
    });
    return;
  }

  const fields = profileFields(req, res);
  if (!fields) return;

  try {
    res
      .status(201)
      .json(
        await riderService.addRider(
          res.locals["userId"],
          email.data.email,
          fields,
          idPhotos(req),
        ),
      );
  } catch (error) {
    sendRiderError(res, error);
  }
}

export async function getRider(req: Request, res: Response) {
  const id = riderIdSchema.safeParse(req.params["userId"]);

  if (!id.success) {
    res.status(404).json({ message: "Rider not found." });
    return;
  }

  try {
    res.json(await riderService.getRider(id.data));
  } catch (error) {
    sendRiderError(res, error);
  }
}

export async function updateRider(req: Request, res: Response) {
  const id = riderIdSchema.safeParse(req.params["userId"]);

  if (!id.success) {
    res.status(404).json({ message: "Rider not found." });
    return;
  }

  const fields = profileFields(req, res);
  if (!fields) return;

  try {
    res.json(
      await riderService.updateRider(
        res.locals["userId"],
        id.data,
        fields,
        idPhotos(req),
      ),
    );
  } catch (error) {
    sendRiderError(res, error);
  }
}

export async function getRiderDay(req: Request, res: Response) {
  const id = riderIdSchema.safeParse(req.params["userId"]);
  const query = riderDayQuerySchema.safeParse(req.query);

  if (!id.success) {
    res.status(404).json({ message: "Rider not found." });
    return;
  }
  if (!query.success) {
    res.status(422).json({ message: "Use ?date=YYYY-MM-DD." });
    return;
  }

  res.json(await riderService.listRiderDay(id.data, query.data.date));
}

export async function getRiderTrail(req: Request, res: Response) {
  const id = riderIdSchema.safeParse(req.params["userId"]);
  const query = riderDayQuerySchema.safeParse(req.query);

  if (!id.success) {
    res.status(404).json({ message: "Rider not found." });
    return;
  }
  if (!query.success) {
    res.status(422).json({ message: "Use ?date=YYYY-MM-DD." });
    return;
  }

  res.json(await riderService.listRiderTrail(id.data, query.data.date));
}

export async function getSettings(_req: Request, res: Response) {
  res.json({ dropOffRange: await riderService.getDropOffRange() });
}

export async function updateSettings(req: Request, res: Response) {
  const body = dropOffRangeSchema.safeParse(req.body);

  if (!body.success) {
    res.status(422).json({
      field: "dropOffRange",
      message: "Enter a range from 25 to 1000 meters.",
    });
    return;
  }

  res.json(await riderService.setDropOffRange(body.data.dropOffRange));
}

export async function removeRider(req: Request, res: Response) {
  const id = riderIdSchema.safeParse(req.params["userId"]);

  if (!id.success) {
    res.status(404).json({ message: "Rider not found." });
    return;
  }

  try {
    await riderService.removeRider(id.data);
    res.sendStatus(204);
  } catch (error) {
    sendRiderError(res, error);
  }
}
