import "dotenv/config";
import { betterAuth } from "better-auth";
import { Pool } from "pg";

const databaseUrl = process.env["DATABASE_URL"];

if (!databaseUrl) {
  throw new Error("DATABASE_URL is not set");
}

export const auth = betterAuth({
  database: new Pool({ connectionString: databaseUrl }),
  trustedOrigins: [process.env["FRONTEND_ORIGIN"] ?? "http://localhost:3000"],
  baseURL: process.env["BETTER_AUTH_URL"],
  // Keeps the signed-in session in a signed cookie for 5 minutes, so most
  // requests skip the session lookup in the database. A sign-out elsewhere or
  // a role change can take up to 5 minutes to reach a browser.
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60,
    },
  },
  socialProviders: {
    google: {
      clientId: process.env["GOOGLE_CLIENT_ID"] as string,
      clientSecret: process.env["GOOGLE_CLIENT_SECRET"] as string,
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
