import type { NextFunction, Request, Response } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../services/auth.js";

export async function postLogin(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    const path = !session
      ? "/login"
      : session.user.role === "ADMIN"
        ? "/admin"
        : session.user.role === "RIDER"
          ? "/rider"
          : "/";

    const frontendOrigin =
      process.env["FRONTEND_ORIGIN"] ?? "http://localhost:3000";
    res.redirect(new URL(path, frontendOrigin).toString());
  } catch (error) {
    next(error);
  }
}
