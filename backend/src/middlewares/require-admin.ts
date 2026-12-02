import type { NextFunction, Request, Response } from "express";
import { auth } from "../services/auth.js";
import { fromNodeHeaders } from "better-auth/node";

export async function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session) {
      res.sendStatus(401);
      return;
    }

    if (session.user.role !== "ADMIN") {
      res.sendStatus(403);
      return;
    }

    next();
  } catch (error) {
    next(error);
  }
}
