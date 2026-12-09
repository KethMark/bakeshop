import type { NextFunction, Request, Response } from "express";
import { auth } from "../services/auth.js";
import { fromNodeHeaders } from "better-auth/node";

// Lets the request through only for a signed-in account with this role, and
// puts its id in res.locals.userId
export function requireRole(role: "ADMIN" | "RIDER") {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const session = await auth.api.getSession({
        headers: fromNodeHeaders(req.headers),
      });

      if (!session) {
        res.sendStatus(401);
        return;
      }

      if (session.user.role !== role) {
        res.sendStatus(403);
        return;
      }

      res.locals["userId"] = session.user.id;
      next();
    } catch (error) {
      next(error);
    }
  };
}
