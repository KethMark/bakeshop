import type { Request, Response } from "express";
import { z } from "zod";

import * as adminCustomerService from "../services/admin-customer.service.js";

// Customers are identified by their account (user) id
const customerIdSchema = z.string().trim().min(1).max(100);

export async function getCustomers(_req: Request, res: Response) {
  res.json(await adminCustomerService.listCustomers());
}

export async function getCustomer(req: Request, res: Response) {
  const id = customerIdSchema.safeParse(req.params["id"]);

  if (!id.success) {
    res.status(404).json({ message: "Customer not found." });
    return;
  }

  try {
    res.json(await adminCustomerService.getCustomer(id.data));
  } catch (error) {
    if (error instanceof adminCustomerService.AdminCustomerError) {
      res.status(error.status).json({ message: error.message });
      return;
    }
    throw error;
  }
}