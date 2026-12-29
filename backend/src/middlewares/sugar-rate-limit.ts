import type { NextFunction, Request, Response } from "express";
import { fromNodeHeaders } from "better-auth/node";

import { auth } from "../services/auth.js";
import { checkSugarLimit } from "../services/sugar-rate-limit.service.js";

export type SugarSession = Awaited<ReturnType<typeof auth.api.getSession>>;

// The caller's IP address. On Vercel the first x-forwarded-for entry is set by
// Vercel itself, so it can't be faked by the browser.
export function clientIp(req: Request) {
  const forwarded = req.headers["x-forwarded-for"];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)
    ?.split(",")[0]
    ?.trim();
  return first || req.socket.remoteAddress || "unknown";
}

// Runs before the message body is read, so a blocked caller costs nothing.
// Puts the session in res.locals.sugarSession for the controller.
export async function limitSugar(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });
    res.locals["sugarSession"] = session;

    // Only messages count, not picking up a reply again or stopping one
    if (req.method !== "POST") {
      next();
      return;
    }

    const result = session
      ? await checkSugarLimit(
          `user:${session.user.id}`,
          session.user.role === "ADMIN" ? "admin" : "customer",
        )
      : await checkSugarLimit(`ip:${clientIp(req)}`, "guest");

    if (result.allowed) {
      next();
      return;
    }

    const wait =
      result.window === "minute"
        ? "Please wait a minute and try again."
        : session
          ? "You've reached today's limit. Please come back tomorrow."
          : "You've reached today's limit. Sign in to keep chatting.";

    res.setHeader("Retry-After", String(result.retryAfter));
    res.status(429).json({
      message: `Sugar needs a short break. ${wait}`,
      retryAfter: result.retryAfter,
    });
  } catch (error) {
    next(error);
  }
}
