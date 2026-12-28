import "dotenv/config";
import { betterAuth } from "better-auth";
import { Pool } from "pg";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { emailOTP } from "better-auth/plugins";
import { db } from "../prisma/db.js";
import { sendEmail, signInCodeEmail } from "./email.service.js";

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
      const user = await db.orm.public.User.where({ email })
        .include("block")
        .first();
      if (user?.block) throw blockedError();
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
