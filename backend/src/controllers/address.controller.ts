import type { Request, Response } from "express";

import * as addressService from "../services/address.service.js";
import { addressSchema } from "../validators/address.validator.js";

export async function getAddresses(_req: Request, res: Response) {
  const addresses = await addressService.listAddresses(res.locals["userId"]);

  // Don't send the internal customerId
  res.json(addresses.map(({ customerId, ...address }) => address));
}

export async function addAddress(req: Request, res: Response) {
  const body = addressSchema.safeParse(req.body);

  if (!body.success) {
    res.status(422).json({
      message: "Complete all fields. Use a phone number like 09171234567.",
    });
    return;
  }

  const { customerId, ...address } = await addressService.createAddress(
    res.locals["userId"],
    body.data,
  );

  res.status(201).json(address);
}