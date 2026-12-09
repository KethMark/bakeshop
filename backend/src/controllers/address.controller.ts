import type { Request, Response } from "express";

import * as addressService from "../services/address.service.js";
import {
  addressIdSchema,
  addressSchema,
} from "../validators/address.validator.js";

const invalidAddressMessage =
  "Complete all fields, choose a city and barangay in Bohol, pin your house on the map, and use a phone number like 09171234567.";

// Don't send the internal customerId
function toResponse<T extends { customerId: number }>({
  customerId,
  ...address
}: T) {
  return address;
}

function sendAddressError(res: Response, error: unknown) {
  if (error instanceof addressService.AddressError) {
    res.status(error.status).json({ message: error.message });
    return true;
  }
  return false;
}

export async function getAddresses(_req: Request, res: Response) {
  const addresses = await addressService.listAddresses(res.locals["userId"]);
  res.json(addresses.map(toResponse));
}

export async function addAddress(req: Request, res: Response) {
  const body = addressSchema.safeParse(req.body);

  if (!body.success) {
    res.status(422).json({ message: invalidAddressMessage });
    return;
  }

  try {
    const address = await addressService.createAddress(
      res.locals["userId"],
      body.data,
    );
    res.status(201).json(toResponse(address));
  } catch (error) {
    if (!sendAddressError(res, error)) throw error;
  }
}

export async function editAddress(req: Request, res: Response) {
  const id = addressIdSchema.safeParse(req.params["id"]);
  const body = addressSchema.safeParse(req.body);

  if (!id.success) {
    res.status(404).json({ message: "Address not found." });
    return;
  }

  if (!body.success) {
    res.status(422).json({ message: invalidAddressMessage });
    return;
  }

  try {
    const address = await addressService.updateAddress(
      res.locals["userId"],
      id.data,
      body.data,
    );
    if (!address) throw new addressService.AddressError(404, "Address not found.");
    res.json(toResponse(address));
  } catch (error) {
    if (!sendAddressError(res, error)) throw error;
  }
}

export async function removeAddress(req: Request, res: Response) {
  const id = addressIdSchema.safeParse(req.params["id"]);

  if (!id.success) {
    res.status(404).json({ message: "Address not found." });
    return;
  }

  try {
    await addressService.deleteAddress(res.locals["userId"], id.data);
    res.status(204).end();
  } catch (error) {
    if (!sendAddressError(res, error)) throw error;
  }
}
