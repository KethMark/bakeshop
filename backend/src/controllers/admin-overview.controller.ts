import type { Request, Response } from "express";

import { getOverview } from "../services/admin-overview.service.js";

export async function getAdminOverview(_req: Request, res: Response) {
  res.json(await getOverview());
}