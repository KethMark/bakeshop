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
