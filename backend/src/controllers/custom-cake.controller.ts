import type { Request, Response } from "express";

import * as customCakeService from "../services/custom-cake.service.js";
import { OrderError } from "../services/order.service.js";
import {
  acceptCakePriceSchema,
  cakeCodeSchema,
  cakePriceSchema,
  declineCakeSchema,
  sendCakeRequestSchema,
} from "../validators/custom-cake.validator.js";

function sendCakeError(res: Response, error: unknown) {
  if (
    error instanceof customCakeService.CustomCakeError ||
    error instanceof OrderError
  ) {
    res.status(error.status).json({ message: error.message });
    return;
  }
  throw error;
}

function cakeCode(req: Request, res: Response) {
  const code = cakeCodeSchema.safeParse(req.params["code"]);
  if (!code.success) {
    res.status(404).json({ message: "Custom cake request not found." });
    return null;
  }
  return code.data;
}

// ---- Customer ----

export function getCakeOptions(_req: Request, res: Response) {
  res.json(customCakeService.cakeOptions());
}

// Sugar reads the photo and fills in a draft
export async function readCakePhoto(req: Request, res: Response) {
  if (!req.file?.size) {
    res.status(422).json({ message: "Choose a photo of the cake." });
    return;
  }

  try {
    res
      .status(201)
      .json(
        await customCakeService.createDraft(
          res.locals["userId"],
          req.file.buffer,
        ),
      );
  } catch (error) {
    sendCakeError(res, error);
  }
}

export async function getMyCakeRequests(_req: Request, res: Response) {
  res.json(await customCakeService.listMyRequests(res.locals["userId"]));
}

export async function getMyCakeRequest(req: Request, res: Response) {
  const code = cakeCode(req, res);
  if (!code) return;

  try {
    res.json(await customCakeService.getMyRequest(res.locals["userId"], code));
  } catch (error) {
    sendCakeError(res, error);
  }
}

export async function sendCakeRequest(req: Request, res: Response) {
  const body = sendCakeRequestSchema.safeParse(req.body);
  if (!body.success) {
    res.status(422).json({ message: "Check the cake details." });
    return;
  }

  const { code, ...details } = body.data;
  try {
    res
      .status(201)
      .json(
        await customCakeService.sendRequest(
          res.locals["userId"],
          details,
          code,
        ),
      );
  } catch (error) {
    sendCakeError(res, error);
  }
}

export async function acceptCakePrice(req: Request, res: Response) {
  const code = cakeCode(req, res);
  if (!code) return;
  const body = acceptCakePriceSchema.safeParse(req.body);
  if (!body.success) {
    res.status(422).json({ message: "Choose a delivery address." });
    return;
  }

  try {
    res
      .status(201)
      .json(
        await customCakeService.acceptPrice(
          res.locals["userId"],
          code,
          body.data.addressId,
        ),
      );
  } catch (error) {
    sendCakeError(res, error);
  }
}

export async function cancelCakeRequest(req: Request, res: Response) {
  const code = cakeCode(req, res);
  if (!code) return;

  try {
    await customCakeService.cancelMyRequest(res.locals["userId"], code);
    res.status(204).end();
  } catch (error) {
    sendCakeError(res, error);
  }
}

// ---- Admin ----

export async function getCakeRequests(_req: Request, res: Response) {
  res.json(await customCakeService.listRequests());
}

export async function sendCakePrice(req: Request, res: Response) {
  const code = cakeCode(req, res);
  if (!code) return;
  const body = cakePriceSchema.safeParse(req.body);
  if (!body.success) {
    res.status(422).json({ message: "Enter the price and the ready time." });
    return;
  }

  try {
    await customCakeService.sendPrice(code, body.data.price, body.data.readyAt);
    res.status(204).end();
  } catch (error) {
    sendCakeError(res, error);
  }
}

export async function declineCakeRequest(req: Request, res: Response) {
  const code = cakeCode(req, res);
  if (!code) return;
  const body = declineCakeSchema.safeParse(req.body);
  if (!body.success) {
    res.status(422).json({ message: "Tell the customer why." });
    return;
  }

  try {
    await customCakeService.declineRequest(code, body.data.reason);
    res.status(204).end();
  } catch (error) {
    sendCakeError(res, error);
  }
}
