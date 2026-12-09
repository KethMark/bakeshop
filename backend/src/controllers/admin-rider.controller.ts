import type { Request, Response } from "express";

import * as riderService from "../services/rider.service.js";
import {
  riderEmailSchema,
  riderIdSchema,
} from "../validators/rider.validator.js";

export async function getRiders(_req: Request, res: Response) {
  res.json(await riderService.listRiders());
}

export async function addRider(req: Request, res: Response) {
  const body = riderEmailSchema.safeParse(req.body);

  if (!body.success) {
    res.status(422).json({ message: "Enter the rider's Google email." });
    return;
  }

  try {
    res.status(201).json(await riderService.addRider(body.data.email));
  } catch (error) {
    if (error instanceof riderService.RiderError) {
      res.status(error.status).json({ message: error.message });
      return;
    }
    throw error;
  }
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
    if (error instanceof riderService.RiderError) {
      res.status(error.status).json({ message: error.message });
      return;
    }
    throw error;
  }
}
