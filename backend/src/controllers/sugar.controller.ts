import type { Request, Response } from "express";
import { fromNodeHeaders } from "better-auth/node";

import { auth } from "../services/auth.js";
import { streamSugarReply } from "../services/sugar.service.js";

export async function chatWithSugar(req: Request, res: Response) {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });
  const role = session?.user.role === "ADMIN" ? "admin" : "customer";

  await streamSugarReply(req.body.messages, res, role, session?.user.id ?? null);
}