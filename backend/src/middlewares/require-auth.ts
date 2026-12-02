import type { NextFunction, Request, Response } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../services/auth.js";

export async function requireAuth (req: Request, res: Response, next: NextFunction) {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session) {
      res.status(401).json({ message: "Please sign in." });
      return;
    }

    res.locals["userId"] = session.user.id;
    next();
  } catch (error) {
    next(error);
  }
};