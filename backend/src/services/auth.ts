import "dotenv/config";
import { betterAuth } from "better-auth";
import { Pool } from "pg";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { emailOTP } from "better-auth/plugins";
import { z } from "zod";
import { db } from "../prisma/db.js";
import { sendEmail, signInCodeEmail } from "./email.service.js";
import { countMessage, forwardedIp } from "./sugar-rate-limit.service.js";

const databaseUrl = process.env["DATABASE_URL"];

if (!databaseUrl) {
  throw new Error("DATABASE_URL is not set");
}

function blockedError() {
  return new APIError("FORBIDDEN", {
    code: "ACCOUNT_BLOCKED",
    message: "This account is blocked.",
  });
}

// Sign-in codes per hour, so a script can't flood someone's inbox or use up
// the shop's emails. better-auth's own limit (3 a minute per IP address) is
// kept in each server's memory; these counts are shared. Phones on mobile data
// can share an IP address, so that limit is higher.
const CODES_PER_EMAIL = 5;
const CODES_PER_IP = 30;
// The longest an email address can be
const MAX_EMAIL_LENGTH = 254;

// The inbox an email reaches, for counting only. name+1@ and name+2@ reach the
// same one, and Gmail ignores dots and has two names for its own address.
function inboxOf(email: string) {
  const at = email.lastIndexOf("@");
  const name = email.slice(0, at).replace(/\+.*$/, "");
  const domain = email.slice(at + 1);
  return domain === "gmail.com" || domain === "googlemail.com"
    ? `${name.replaceAll(".", "")}@gmail.com`
    : `${name}@${domain}`;
}

async function limitCodes(email: string, ip: string | undefined) {
  const limits: [string, number][] = [];
  // First, so a blocked caller can't use up someone else's codes
  if (ip) limits.push([`code:ip:${ip}`, CODES_PER_IP]);
  limits.push([`code:email:${inboxOf(email)}`, CODES_PER_EMAIL]);

  for (const [key, max] of limits) {
    const { count } = await countMessage(key, 60 * 60);
    if (count > max) {
      throw new APIError("TOO_MANY_REQUESTS", {
        code: "TOO_MANY_CODES",
        message: "Too many codes. Try again in an hour.",
      });
    }
  }
}

// Requests for a sign-in code whose email couldn't be sent
const failedSends = new WeakSet<Request>();

export const auth = betterAuth({
  database: new Pool({ connectionString: databaseUrl }),
  trustedOrigins: [process.env["FRONTEND_ORIGIN"] ?? "http://localhost:3000"],
  baseURL: process.env["BETTER_AUTH_URL"],
  socialProviders: {
    google: {
      clientId: process.env["GOOGLE_CLIENT_ID"] as string,
      clientSecret: process.env["GOOGLE_CLIENT_SECRET"] as string,
    },
  },
  plugins: [
    // Sign in with a 6-digit code sent to the email; a new email makes a new
    // account, like a first Google sign-in does
    emailOTP({
      otpLength: 6,
      expiresIn: 5 * 60,
      allowedAttempts: 5,
      storeOTP: "hashed",
      async sendVerificationOTP({ email, otp, type }, ctx) {
        if (type !== "sign-in") return;
        // Awaited: on Vercel the server is paused as soon as the response is
        // sent, so an email still sending then would wait for the next
        // request.
        try {
          await sendEmail(signInCodeEmail(email, otp));
        } catch (error) {
          // better-auth only logs this error and still answers with success,
          // so the after hook below turns it into an error
          if (ctx?.request) failedSends.add(ctx.request);
          throw error;
        }
      },
    }),
  ],
  hooks: {
    // A blocked account gets no sign-in code, and the sign-in page says why.
    // Checked here because an error thrown while sending the code is only
    // logged, and the page would wait for an email that never comes.
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/email-otp/send-verification-otp") return;
      const email = String(ctx.body?.email ?? "").toLowerCase();
      if (email.length > MAX_EMAIL_LENGTH) {
        throw new APIError("BAD_REQUEST", {
          code: "INVALID_EMAIL",
          message: "Enter a valid email address.",
        });
      }
      const user = await db.orm.public.User.where({ email })
        .include("block")
        .first();
      if (user?.block) throw blockedError();

      // better-auth turns down anything else without sending an email
      if (ctx.body?.type === "sign-in" && z.email().safeParse(email).success) {
        await limitCodes(
          email,
          forwardedIp(ctx.headers?.get("x-forwarded-for")),
        );
      }
    }),
    // The sign-in page asks the person to try again, instead of waiting for a
    // code that never comes
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.request && failedSends.has(ctx.request)) {
        throw new APIError("BAD_GATEWAY", {
          code: "EMAIL_NOT_SENT",
          message: "The sign-in code could not be sent.",
        });
      }
    }),
  },
  databaseHooks: {
    session: {
      create: {
        // A blocked account can't sign in. Google sends the code to the
        // login page as ?error=ACCOUNT_BLOCKED; the email code sign-in
        // answers with it (normally already when the code is asked for).
        async before(session) {
          const block = await db.orm.public.AccountBlock.where({
            userId: session.userId,
          }).first();
          if (block) throw blockedError();
        },
      },
    },
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "USER",
        input: false,
      },
    },
  },
});
