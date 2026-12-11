import type { Request, Response } from "express";

import type { SugarSession } from "../middlewares/sugar-rate-limit.js";
import { streamSugarReply } from "../services/sugar.service.js";

// The session was read by limitSugar, which runs first
export async function chatWithSugar(req: Request, res: Response) {
  const session = res.locals["sugarSession"] as SugarSession;
  const role = session?.user.role === "ADMIN" ? "admin" : "customer";

  await streamSugarReply(req.body.messages, res, role, session?.user.id ?? null);
}
