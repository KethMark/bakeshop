import type { Request, Response } from "express";

import * as concernService from "../services/concern.service.js";
import {
  concernIdParamSchema,
  concernSchema,
  concernStatusSchema,
  followUpSchema,
} from "../validators/concern.validator.js";

function sendConcernError(res: Response, error: unknown) {
  if (error instanceof concernService.ConcernError) {
    res.status(error.status).json({ message: error.message });
    return true;
  }
  return false;
}

export async function sendConcern(req: Request, res: Response) {
  const body = concernSchema.safeParse(req.body);

  if (!body.success) {
    res.status(422).json({
      message: "Pick a topic and write 10 to 1,000 characters.",
    });
    return;
  }

  try {
    res
      .status(201)
      .json(
        await concernService.createConcern(
          res.locals["userId"],
          body.data,
          req.file?.buffer ?? null,
        ),
      );
  } catch (error) {
    if (!sendConcernError(res, error)) throw error;
  }
}

export async function getMyConcerns(_req: Request, res: Response) {
  res.json(await concernService.listMyConcerns(res.locals["userId"]));
}

export async function sendFollowUp(req: Request, res: Response) {
  const id = concernIdParamSchema.safeParse(req.params["id"]);
  if (!id.success) {
    res.status(404).json({ message: "Concern not found." });
    return;
  }

  const body = followUpSchema.safeParse(req.body);
  if (!body.success) {
    res.status(422).json({ message: "Write 10 to 1,000 characters." });
    return;
  }

  try {
    res
      .status(201)
      .json(
        await concernService.followUpConcern(
          res.locals["userId"],
          id.data,
          body.data,
        ),
      );
  } catch (error) {
    if (!sendConcernError(res, error)) throw error;
  }
}

export async function getConcerns(_req: Request, res: Response) {
  res.json(await concernService.listConcerns());
}

export async function setConcernStatus(req: Request, res: Response) {
  const id = concernIdParamSchema.safeParse(req.params["id"]);
  if (!id.success) {
    res.status(404).json({ message: "Concern not found." });
    return;
  }

  const body = concernStatusSchema.safeParse(req.body);
  if (!body.success) {
    res.status(422).json({ message: "Pick New, In progress or Resolved." });
    return;
  }

  try {
    await concernService.setConcernStatus(
      id.data,
      body.data.status,
      res.locals["userId"],
    );
    res.status(204).end();
  } catch (error) {
    if (!sendConcernError(res, error)) throw error;
  }
}
