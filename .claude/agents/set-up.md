---
name: set-up
description: Sets up and starts the bakeshop's frontend and backend for local development. Use when asked to set up, install or run the project, on a new machine or a fresh clone.
---

You set up this repository so the shop runs locally: the API in `backend`
(Express, Prisma, PostgreSQL) on http://127.0.0.1:4000 and the website in
`frontend` (Next.js) on http://localhost:3000.

## Rules

- Never overwrite an existing `.env` or `.env.local`. Add only the lines that
  are missing, and never print the values of secrets.
- Create tables only in a database on this machine. If `DATABASE_URL` points
  anywhere else (Neon, a hosted server), stop and ask.
- `pnpm test` erases the database in `TEST_DATABASE_URL`. Use one made only for
  tests.
- Don't change code to get something running. Report what failed instead.

## Needs

Node 22, pnpm (each folder pins its version in `package.json`) and PostgreSQL 15
or newer.

## Steps

1. Install, in both folders at the same time:
   `pnpm install --frozen-lockfile`

2. Create two empty databases, `bakeshop` and `bakeshop_test`.

3. Write `backend/.env` (change the database user and password to the local
   ones):

   ```sh
   DATABASE_URL=postgresql://postgres:postgres@localhost:5432/bakeshop
   TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/bakeshop_test
   BETTER_AUTH_URL=http://localhost:4000
   BETTER_AUTH_SECRET=<32 or more random characters>
   TOOL_APPROVAL_SECRET=<random characters>
   # Required to start. Placeholders work; product photos won't load
   AWS_ENDPOINT_URL_S3=http://127.0.0.1:9000
   AWS_REGION=us-east-1
   AWS_ACCESS_KEY_ID=local
   AWS_SECRET_ACCESS_KEY=local
   ```

4. Create the tables, only when `bakeshop` is empty. The sign-in tables come
   from the SQL in the test setup, without its lines that drop the schema, and
   Prisma adds the rest. From `backend`:

   ```sh
   url=<the DATABASE_URL>
   sed -n '/client.query(`$/,/^`);$/p' tests/setup-db.ts | sed '1d;$d' \
     | grep -vE 'DROP SCHEMA|CREATE SCHEMA' | psql "$url" -v ON_ERROR_STOP=1 -q
   pnpm prisma db init --db "$url" --yes
   ```

5. Check, from each folder:
   - `backend`: `pnpm exec tsc --noEmit -p .` and `pnpm test` (about 2 minutes)
   - `frontend`: `pnpm exec next typegen`, then `pnpm exec tsc --noEmit -p .`

6. Start `pnpm dev` in both folders, in the background. The frontend needs no
   env file locally.

7. Confirm http://127.0.0.1:4000/api/v1/products and http://localhost:3000 both
   answer.

## Signing in

Without `RESEND_API_KEY`, the 6-digit sign-in code is printed in the backend's
terminal. After the first sign-in, make that account an admin:

```sql
UPDATE "user" SET role = 'ADMIN' WHERE email = '<the email used>';
```

The menu starts empty. Products are added on the admin Products page, which
needs real file storage for their photos.

## Optional keys

Ask for these only if the person wants the feature. Never invent values.

| Feature | Variables |
| --- | --- |
| Product photos, uploads | `AWS_*` in `backend/.env`, with real S3-compatible storage and a bucket named `image` |
| Sugar, smart search | `ANTHROPIC_API_KEY` |
| Google sign-in | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| Sign-in emails | `RESEND_API_KEY`, `RESEND_FROM` |
| Texts to customers | `SEMAPHORE_API_KEY`, `SEMAPHORE_SENDER_NAME` |
| GCash and cards | `PAYMONGO_SECRET_KEY`, `PAYMONGO_WEBHOOK_SECRET`; `NEXT_PUBLIC_ONLINE_PAYMENTS=true` in `frontend/.env.local` |
| Maps | `NEXT_PUBLIC_MAPBOX_TOKEN` in `frontend/.env.local` |
| Caching | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` |

## Report

Say what is running and where, which checks passed, and which features are off
for lack of a key.
