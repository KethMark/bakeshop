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

    const frontendOrigin =
      process.env["FRONTEND_ORIGIN"] ?? "http://localhost:3000";

    // A customer goes back to the page they signed in from, such as Sugar's
    // sign-in button, but only to a page on the shop's own site
    const next =
      typeof req.query["next"] === "string"
        ? URL.parse(req.query["next"], frontendOrigin)
        : null;

    const path = !session
      ? "/login"
      : session.user.role === "ADMIN"
        ? "/admin"
        : session.user.role === "RIDER"
          ? "/rider"
          : next?.origin === new URL(frontendOrigin).origin
            ? // The whole checked address: a path like "//evil.example" on its
              // own would be read as another site
              next.href
            : "/";

    res.redirect(new URL(path, frontendOrigin).toString());
  } catch (error) {
    next(error);
  }
}
