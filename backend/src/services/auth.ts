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

// Returns null when the key can't be read (a placeholder or a badly pasted
// .p8), so a broken Apple setup turns Apple off instead of stopping the server
async function appleClientSecret(): Promise<string | null> {
  try {
    const key = await importPKCS8(apple.privateKey as string, "ES256");
    return await new SignJWT({})
      .setProtectedHeader({ alg: "ES256", kid: apple.keyId as string })
      .setIssuer(apple.teamId as string)
      .setSubject(apple.clientId as string)
      .setAudience("https://appleid.apple.com")
      .setIssuedAt()
      .setExpirationTime("180d")
      .sign(key);
  } catch (error) {
    console.error("Apple sign-in is off: APPLE_PRIVATE_KEY isn't a valid .p8 key.", error);
    return null;
  }
}

// Apple sign-in stays off until all four Apple values are set and the key is
// valid, so Google keeps working on machines without an Apple Developer account
const appleSecret =
  apple.clientId && apple.teamId && apple.keyId && apple.privateKey
    ? await appleClientSecret()
    : null;
const appleProvider = appleSecret
  ? {
      apple: {
        clientId: apple.clientId as string,
        clientSecret: appleSecret,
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
    ...(appleSecret ? ["https://appleid.apple.com"] : []),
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
