import { db } from "../prisma/db.js";

// Limits how many messages can be sent to Sugar, because every message costs
// Claude credits. The counts live in Postgres (SugarUsage), so the limit holds
// across every server instance, not just the one that took the request.

export type SugarCaller = "guest" | "customer" | "admin";

type Window = { name: string; seconds: number };

const MINUTE: Window = { name: "minute", seconds: 60 };
export const DAY: Window = { name: "day", seconds: 24 * 60 * 60 };

// Messages allowed per window. Guests are counted by IP address, so phones
// sharing one on mobile data also share the guest daily limit.
export const SUGAR_LIMITS: Record<SugarCaller, [Window, number][]> = {
  guest: [
    [MINUTE, 5],
    [DAY, 10],
  ],
  customer: [
    [MINUTE, 10],
    [DAY, 50],
  ],
  admin: [
    [MINUTE, 20],
    [DAY, 100],
  ],
};

export type SugarLimitResult =
  | { allowed: true }
  | { allowed: false; window: string; retryAfter: number };

// The caller's IP address from x-forwarded-for. On Vercel the first entry is
// set by Vercel itself, so it can't be faked by the browser.
export function forwardedIp(header: string | null | undefined) {
  return header?.split(",")[0]?.trim();
}

// Counts one message in a window and returns the new count and how many
// seconds are left in the window. A window that has ended starts again at 1.
// Also counts feedback, concerns, cake photos and requests, chat photos and
// sign-in codes, under keys that start with "feedback:", "concern:",
// "cake-photo:", "cake-request:", "chat-photo:" and "code:".
export async function countMessage(key: string, seconds: number) {
  const plan = db.raw.sql`
    INSERT INTO "public"."SugarUsage" ("key", "windowStart", "count")
    VALUES (${key}, now(), 1)
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "SugarUsage"."windowStart" <= now() - make_interval(secs => ${seconds})
        THEN 1
        ELSE "SugarUsage"."count" + 1
      END,
      "windowStart" = CASE
        WHEN "SugarUsage"."windowStart" <= now() - make_interval(secs => ${seconds})
        THEN now()
        ELSE "SugarUsage"."windowStart"
      END
    RETURNING
      "count",
      GREATEST(1, CEIL(EXTRACT(EPOCH FROM
        "windowStart" + make_interval(secs => ${seconds}) - now()
      )))::int4 AS "retryAfter"
  `
    .returnsRow({
      count: { codecId: "pg/int4@1", nullable: false },
      retryAfter: { codecId: "pg/int4@1", nullable: false },
    })
    .build();

  const [row] = await db.query(plan);
  return row!;
}

// A window's count and seconds left, without adding to it. Undefined once the
// window has ended.
export async function readCount(key: string, seconds: number) {
  const plan = db.raw.sql`
    SELECT
      "count",
      GREATEST(1, CEIL(EXTRACT(EPOCH FROM
        "windowStart" + make_interval(secs => ${seconds}) - now()
      )))::int4 AS "retryAfter"
    FROM "public"."SugarUsage"
    WHERE "key" = ${key}
      AND "windowStart" > now() - make_interval(secs => ${seconds})
  `
    .returnsRow({
      count: { codecId: "pg/int4@1", nullable: false },
      retryAfter: { codecId: "pg/int4@1", nullable: false },
    })
    .build();

  const [row] = await db.query(plan);
  return row;
}

// Rows for windows that ended over a day ago. Run now and then, not on every
// message.
export async function clearOldSugarUsage() {
  const plan = db.raw.sql`
    DELETE FROM "public"."SugarUsage"
    WHERE "windowStart" < now() - make_interval(secs => ${DAY.seconds * 2})
  `
    .affectedCount()
    .build();
  await db.query(plan);
}

// Picking up and stopping replies costs no Claude credits, but every call uses
// Redis. Far more than a chat needs, even with a bad connection.
export const REPLY_CALLS_PER_MINUTE = 120;

// Counts one of those calls, apart from the messages. Returns how many seconds
// to wait, or 0 if it may go through.
export async function checkReplyLimit(who: string) {
  const { count, retryAfter } = await countMessage(
    `${who}:replies`,
    MINUTE.seconds,
  );
  return count > REPLY_CALLS_PER_MINUTE ? retryAfter : 0;
}

// Counts this message for the caller and says whether it may go through.
// who is "user:<id>" for a signed-in account or "ip:<address>" for a guest.
export async function checkSugarLimit(
  who: string,
  caller: SugarCaller,
): Promise<SugarLimitResult> {
  let result: SugarLimitResult = { allowed: true };

  // The shortest window first. A message it blocks never reaches Claude, so
  // the longer windows are only read, to tell the caller the longest wait.
  for (const [window, max] of SUGAR_LIMITS[caller]) {
    const key = `${who}:${window.name}`;
    if (result.allowed) {
      const { count, retryAfter } = await countMessage(key, window.seconds);
      if (count > max)
        result = { allowed: false, window: window.name, retryAfter };
    } else {
      const usage = await readCount(key, window.seconds);
      if (usage && usage.count >= max)
        result = {
          allowed: false,
          window: window.name,
          retryAfter: usage.retryAfter,
        };
    }
  }

  if (Math.random() < 0.01) void clearOldSugarUsage().catch(() => {});
  return result;
}
