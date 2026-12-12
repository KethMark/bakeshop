import { generateText, Output } from "ai";
import { z } from "zod";

import { db } from "../prisma/db.js";
import { SHOP_TIME_ZONE } from "./admin-overview.service.js";
import { claudeModel, claudeOptions } from "./ai-model.js";
import { ORDER_CANCELLED } from "./order-status.js";

// How many past same weekdays the average looks at, e.g. the last 8 Saturdays
const WEEKS_BACK = 8;

// Units sold per product: the average on this weekday over the last few weeks
// (or since its first sale, for a newer product), today so far, last week,
// and a usual week before that. Units count when the order is placed, like
// sales.service.ts, and cancelled orders don't count.
async function salesByProduct() {
  const plan = db.raw.sql`
    WITH t AS (
      SELECT (now() AT TIME ZONE ${SHOP_TIME_ZONE})::date AS today
    ),
    sold AS (
      SELECT
        i."productId",
        (o."createdAt" AT TIME ZONE ${SHOP_TIME_ZONE})::date AS day,
        sum(i."quantity") AS units
      FROM "public"."OrderItem" i
      JOIN "public"."CustomerOrder" o ON o."id" = i."orderId"
      CROSS JOIN t
      WHERE o."status" <> ${ORDER_CANCELLED}
        AND (o."createdAt" AT TIME ZONE ${SHOP_TIME_ZONE})::date
          >= t.today - ${WEEKS_BACK * 7}::int4
      GROUP BY 1, 2
    ),
    per AS (
      SELECT
        s."productId",
        min(s.day) AS first_day,
        sum(s.units) FILTER (
          WHERE s.day < t.today
            AND extract(dow FROM s.day) = extract(dow FROM t.today)
        ) AS same_weekday,
        sum(s.units) FILTER (WHERE s.day = t.today) AS today,
        sum(s.units) FILTER (WHERE s.day >= t.today - 7 AND s.day < t.today)
          AS last_week,
        sum(s.units) FILTER (
          WHERE s.day >= t.today - 28 AND s.day < t.today - 7
        ) AS three_weeks_before
      FROM sold s CROSS JOIN t
      GROUP BY s."productId"
    )
    SELECT
      p."id" AS "productId",
      p."name",
      p."stock",
      p."parStock",
      -- Divide by the same weekdays the product could have sold on
      coalesce(per.same_weekday, 0)::float8 / greatest(1, least(
        ${WEEKS_BACK}::int4,
        ceil(((SELECT today FROM t) - per.first_day) / 7.0)::int4
      ))::float8 AS "weekdayAverage",
      coalesce(per.today, 0)::int4 AS "soldToday",
      coalesce(per.last_week, 0)::int4 AS "soldLastWeek",
      (coalesce(per.three_weeks_before, 0) / 3.0)::float8 AS "usualWeek"
    FROM "public"."Product" p
    LEFT JOIN per ON per."productId" = p."id"
    WHERE NOT p."customCake"
    ORDER BY p."name"
  `
    .returnsRow({
      productId: { codecId: "pg/int4@1", nullable: false },
      name: { codecId: "pg/text@1", nullable: false },
      stock: { codecId: "pg/int4@1", nullable: false },
      parStock: { codecId: "pg/int4@1", nullable: false },
      weekdayAverage: { codecId: "pg/float8@1", nullable: false },
      soldToday: { codecId: "pg/int4@1", nullable: false },
      soldLastWeek: { codecId: "pg/int4@1", nullable: false },
      usualWeek: { codecId: "pg/float8@1", nullable: false },
    })
    .build();

  return db.query(plan);
}

// Today's date and weekday in the shop's time zone, like "2026-12-12"
function shopToday() {
  const now = new Date();
  const day = now.toLocaleDateString("en-CA", { timeZone: SHOP_TIME_ZONE });
  const weekday = now.toLocaleDateString("en-US", {
    timeZone: SHOP_TIME_ZONE,
    weekday: "long",
  });
  return { day, weekday };
}

export type BakePlanItem = {
  productId: number;
  name: string;
  stock: number;
  parStock: number;
  // Units expected to sell today, from the weekday average
  expected: number;
  soldToday: number;
  // Units to bake so stock covers what's still expected today
  bake: number;
  soldLastWeek: number;
  usualWeek: number;
};

// The numbers, worked out in code so Sugar never makes them up. Products
// nobody is expected to buy today are left out.
export async function bakePlanItems(): Promise<BakePlanItem[]> {
  const rows = await salesByProduct();

  return rows
    .map((row) => {
      const expected = Math.round(row.weekdayAverage);
      const stillExpected = Math.max(0, expected - row.soldToday);
      return {
        productId: row.productId,
        name: row.name,
        stock: row.stock,
        parStock: row.parStock,
        expected,
        soldToday: row.soldToday,
        bake: Math.max(0, stillExpected - row.stock),
        soldLastWeek: row.soldLastWeek,
        usualWeek: Math.round(row.usualWeek),
      };
    })
    .filter((item) => item.expected > 0 || item.soldToday > 0)
    .sort((a, b) => b.bake - a.bake || b.expected - a.expected);
}

// What Sugar writes about the plan. The why lines and the tip are checked
// against the plan's products before they're shown.
const notesSchema = z.object({
  summary: z.string(),
  items: z.array(
    z.object({
      productId: z.number().int(),
      why: z.string(),
      flag: z.enum(["mayRunOut", "slow"]).nullable(),
    }),
  ),
  tip: z
    .object({
      productId: z.number().int(),
      parStock: z.number().int(),
      reason: z.string(),
    })
    .nullable(),
});

export type BakePlanNotes = z.infer<typeof notesSchema>;

async function writeNotes(
  items: BakePlanItem[],
  today: ReturnType<typeof shopToday>,
) {
  const { output } = await generateText({
    model: claudeModel,
    providerOptions: claudeOptions,
    output: Output.object({ schema: notesSchema }),
    prompt: `You help a small bakeshop in Bohol, Philippines plan today's baking. Today is ${today.weekday}, ${today.day}.

The numbers below are already worked out and must not be changed:
- expected: units expected to sell today (average on ${today.weekday}s over up to the last ${WEEKS_BACK} weeks)
- soldToday: units already ordered today
- stock: units in stock now (orders already took theirs)
- bake: units to bake now
- soldLastWeek and usualWeek: units in the last 7 days, and in an average week before that

${JSON.stringify(items)}

Write, in plain friendly English for the shop owner:
- summary: 1 or 2 short sentences about today, mentioning anything that may make it busier or quieter, like the 15th or last day of the month (paydays), weekends, or the Christmas season. Don't promise exact numbers that aren't in the data.
- items: one entry per product above, with "why": one short sentence (under 80 characters) explaining its bake number from the data. flag is "mayRunOut" when bake is above 0 and the product sold more than usual lately, "slow" when it sold clearly less than usual lately, otherwise null.
- tip: at most one par level change worth making, for a product that's clearly selling much more or less than its parStock suggests, with the new parStock and a one-sentence reason. Use null if nothing stands out.`,
  });

  const known = new Set(items.map((item) => item.productId));
  return {
    summary: output.summary,
    items: output.items.filter((item) => known.has(item.productId)),
    tip:
      output.tip &&
      known.has(output.tip.productId) &&
      output.tip.parStock >= 1 &&
      output.tip.parStock <= 10_000
        ? output.tip
        : null,
  } satisfies BakePlanNotes;
}

async function savedNotes(day: string) {
  const saved = await db.orm.public.BakePlanNote.where({ day }).first();
  if (!saved) return null;
  const parsed = notesSchema.safeParse(JSON.parse(saved.notes));
  return parsed.success
    ? { notes: parsed.data, writtenAt: saved.createdAt }
    : null;
}

// Today's notes, written by Sugar on the first visit of the day and saved.
// Null if there's nothing to plan or Claude can't be reached; the plan still
// shows its numbers then.
async function notesFor(
  items: BakePlanItem[],
  today: ReturnType<typeof shopToday>,
) {
  const saved = await savedNotes(today.day);
  if (saved) return saved;
  if (items.length === 0) return { notes: null, writtenAt: null };

  try {
    const notes = await writeNotes(items, today);
    // Two admins opening the page at once both write; the first one is kept
    const plan = db.raw.sql`
      INSERT INTO "public"."BakePlanNote" ("day", "notes")
      VALUES (${today.day}, ${JSON.stringify(notes)})
      ON CONFLICT ("day") DO NOTHING
    `
      .affectedCount()
      .build();
    await db.query(plan);
    return (await savedNotes(today.day)) ?? { notes, writtenAt: new Date() };
  } catch (error) {
    console.error("Sugar couldn't write the bake plan notes.", error);
    return { notes: null, writtenAt: null };
  }
}

export async function getBakePlan() {
  const today = shopToday();
  const items = await bakePlanItems();
  const { notes, writtenAt } = await notesFor(items, today);

  return { day: today.day, weekday: today.weekday, items, notes, writtenAt };
}

export type BakePlan = Awaited<ReturnType<typeof getBakePlan>>;
