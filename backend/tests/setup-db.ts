// Rebuilds the test database from the contract before a test run. Everything
// in it is deleted, so it only runs against TEST_DATABASE_URL.
import { execFileSync } from "node:child_process";
import pg from "pg";

import { testDatabaseUrl } from "./helpers.js";

const client = new pg.Client({ connectionString: testDatabaseUrl });
await client.connect();

// better-auth owns the sign-in tables (account and session are "external" in
// the contract), so they are created here before Prisma adds the rest.
await client.query(`
  DROP SCHEMA IF EXISTS "public", "prisma_contract" CASCADE;
  CREATE SCHEMA "public";

  CREATE TABLE "user" (
    "id" text PRIMARY KEY,
    "name" text NOT NULL,
    "email" text NOT NULL UNIQUE,
    "emailVerified" boolean NOT NULL,
    "image" text,
    "createdAt" timestamptz NOT NULL DEFAULT now(),
    "updatedAt" timestamptz NOT NULL DEFAULT now()
  );

  CREATE TABLE "account" (
    "id" text PRIMARY KEY,
    "accountId" text NOT NULL,
    "providerId" text NOT NULL,
    "userId" text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
    "accessToken" text,
    "refreshToken" text,
    "idToken" text,
    "accessTokenExpiresAt" timestamptz,
    "refreshTokenExpiresAt" timestamptz,
    "scope" text,
    "password" text,
    "createdAt" timestamptz NOT NULL DEFAULT now(),
    "updatedAt" timestamptz NOT NULL
  );

  CREATE TABLE "session" (
    "id" text PRIMARY KEY,
    "expiresAt" timestamptz NOT NULL,
    "token" text NOT NULL UNIQUE,
    "createdAt" timestamptz NOT NULL DEFAULT now(),
    "updatedAt" timestamptz NOT NULL,
    "ipAddress" text,
    "userAgent" text,
    "userId" text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE
  );
`);
await client.end();

execFileSync(
  "pnpm",
  ["prisma", "db", "init", "--db", testDatabaseUrl, "--yes", "--quiet"],
  { stdio: "inherit", shell: process.platform === "win32" },
);
