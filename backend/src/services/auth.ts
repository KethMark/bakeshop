import "dotenv/config";
import { betterAuth } from "better-auth";
import { Pool } from "pg";
import { importPKCS8, SignJWT } from "jose";

const databaseUrl = process.env["DATABASE_URL"];

if (!databaseUrl) {
  throw new Error("DATABASE_URL is not set");
}

// Apple wants its client secret as a JWT signed with the .p8 key, not a plain
// string. Apple rejects one that lasts more than six months, so we sign a fresh
// 180-day one each time the server starts.
const apple = {
  clientId: process.env["APPLE_CLIENT_ID"],
  teamId: process.env["APPLE_TEAM_ID"],
  keyId: process.env["APPLE_KEY_ID"],
  // Env files often store the key on one line with literal \n
  privateKey: process.env["APPLE_PRIVATE_KEY"]?.replace(/\\n/g, "\n"),
  appBundleIdentifier: process.env["APPLE_APP_BUNDLE_IDENTIFIER"],
};

async function appleClientSecret(): Promise<string> {
  const key = await importPKCS8(apple.privateKey as string, "ES256");
  return new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: apple.keyId as string })
    .setIssuer(apple.teamId as string)
    .setSubject(apple.clientId as string)
    .setAudience("https://appleid.apple.com")
    .setIssuedAt()
    .setExpirationTime("180d")
    .sign(key);
}

// Apple sign-in stays off until all four Apple values are set, so Google keeps
// working on machines without an Apple Developer account
const appleEnabled = Boolean(
  apple.clientId && apple.teamId && apple.keyId && apple.privateKey,
);

const appleProvider = appleEnabled
  ? {
      apple: {
        clientId: apple.clientId as string,
        clientSecret: await appleClientSecret(),
        ...(apple.appBundleIdentifier
          ? { appBundleIdentifier: apple.appBundleIdentifier }
          : {}),
      },
    }
  : {};

export const auth = betterAuth({
  database: new Pool({ connectionString: databaseUrl }),
  trustedOrigins: [
    process.env["FRONTEND_ORIGIN"] ?? "http://localhost:3000",
    // Apple posts the sign-in result back from its own page
    ...(appleEnabled ? ["https://appleid.apple.com"] : []),
  ],
  baseURL: process.env["BETTER_AUTH_URL"],
  socialProviders: {
    google: {
      clientId: process.env["GOOGLE_CLIENT_ID"] as string,
      clientSecret: process.env["GOOGLE_CLIENT_SECRET"] as string,
    },
    ...appleProvider,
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
