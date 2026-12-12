import type { Request, Response } from "express";

import { getBakePlan } from "../services/bake-plan.service.js";

export async function getAdminBakePlan(_req: Request, res: Response) {
  res.json(await getBakePlan());
}
