import "dotenv/config";
import { betterAuth } from "better-auth";
import { Pool } from "pg";
import { emailOTP } from "better-auth/plugins";
import { sendEmail, signInCodeEmail } from "./email.service.js";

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
  plugins: [
    // Sign in with a 6-digit code sent to the email; a new email makes a new
    // account, like a first Google sign-in does
    emailOTP({
      otpLength: 6,
      expiresIn: 5 * 60,
      allowedAttempts: 5,
      storeOTP: "hashed",
      async sendVerificationOTP({ email, otp, type }) {
        if (type !== "sign-in") return;
        // Not awaited, so the response time doesn't show whether the email
        // has an account
        void sendEmail(signInCodeEmail(email, otp)).catch((error) =>
          console.error("Could not send the sign-in code email.", error),
        );
      },
    }),
  ],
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
