import { waitUntil } from "@vercel/functions";
import type { ToolSet } from "ai";

import { redis, redisOnce } from "../config/redis.js";
import { countMessage } from "./sugar-rate-limit.service.js";

// Keeps Sugar's latest reply in Redis while it is written, so a customer who
// loses their connection can pick it up again. It deletes itself after an
// hour, and no chat is kept in the database. Without Redis there is nothing
// to pick up, and the chat asks the customer to check their cart instead.
const TTL_SECONDS = 60 * 60;
// How often new parts are saved, and how often Stop is checked for
const SAVE_EVERY_MS = 1000;
// A comment sent while Claude is quiet, so a reader knows it's still going
export const ALIVE_EVERY_MS = 10_000;
// With no sign of life for this long, the server writing it has died
const GIVE_UP_MS = 30_000;
const READ_EVERY_MS = 700;

const DONE = "data: [DONE]\n\n";
// A comment, so the reply can be found before its first part is written
const OPEN = ": open\n\n";

// Replies this server is writing now, so Stop can reach them at once. Another
// server hears about a Stop through Redis.
const running = new Map<string, AbortController>();

// who is "user:<id>" or "guest", so an account's replies can only be read by
// that account. A guest's are protected by the ID, which can't be guessed.
export function replyKey(who: string, replyId: string) {
  return `sugar:reply:${who}:${replyId}`;
}

const stopKey = (key: string) => `${key}:stop`;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Whether this is the first time a message with this reply ID arrives. Kept in
// Postgres, which is always there, so a Redis outage can't let one run twice.
export async function claimReply(key: string) {
  const { count } = await countMessage(key, TTL_SECONDS);
  return count === 1;
}

// Opens a reply before Claude is called. previousKey is the chat's last reply,
// which isn't needed anymore, and ends if the chat had given up on it.
export async function openReply(key: string, previousKey: string | null) {
  const controller = new AbortController();
  running.set(key, controller);
  if (previousKey) await stopReply(previousKey).catch(logError);

  let opened = false;
  if (redisOnce) {
    const open = redisOnce.pipeline();
    if (previousKey) open.del(previousKey);
    open.rpush(key, OPEN);
    open.expire(key, TTL_SECONDS);
    opened = await open.exec().then(
      () => true,
      (error) => {
        logError(error);
        return false;
      },
    );
  }

  let saving = false;
  return {
    signal: controller.signal,
    // Saves the reply as it is written. waitUntil keeps the server working
    // until it's finished, also after the customer has gone.
    save: redis
      ? ({ stream }: { stream: ReadableStream<string> }) => {
          saving = true;
          waitUntil(
            saveReply(key, stream, controller, opened)
              .catch(logError)
              .finally(() => running.delete(key)),
          );
        }
      : undefined,
    // For a reply that isn't being saved, such as when it couldn't start
    close: async () => {
      if (saving) return;
      running.delete(key);
      await redis?.del(key).catch(logError);
    },
  };
}

export type SugarReply = Awaited<ReturnType<typeof openReply>>;

async function saveReply(
  key: string,
  stream: ReadableStream<string>,
  controller: AbortController,
  opened: boolean,
) {
  const unsaved = opened ? [] : [OPEN];
  let saved = opened ? 1 : 0;
  // After a failed save, which may have gone through anyway
  let unsure = !opened;
  let savedAt = Date.now();
  let finished = false;
  const reading = (async () => {
    try {
      for await (const event of stream) unsaved.push(event);
    } finally {
      finished = true;
    }
  })();

  while (true) {
    await Promise.race([reading.catch(logError), wait(SAVE_EVERY_MS)]);
    const last = finished;

    try {
      if (unsure) {
        const length = await redisOnce!.llen(key);
        unsaved.splice(0, Math.max(0, length - saved));
        saved = length;
        unsure = false;
      }

      const events = [...unsaved];
      const save = redisOnce!.pipeline();
      save.exists(stopKey(key));
      if (events.length > 0) {
        save.rpush(key, ...events);
        save.expire(key, TTL_SECONDS);
      }
      const [stopped] = await save.exec<[number]>();
      unsaved.splice(0, events.length);
      saved += events.length;
      savedAt = Date.now();

      if (stopped) controller.abort();
    } catch (error) {
      // Tried again a second later, while a browser may still be waiting
      if (last && Date.now() - savedAt > GIVE_UP_MS) throw error;
      logError(error);
      unsure = true;
      if (last) await wait(SAVE_EVERY_MS);
      if (!controller.signal.aborted) continue;
    }

    if (controller.signal.aborted) {
      // Nobody will pick up a reply they stopped
      await redis!.del(key, stopKey(key));
      return;
    }
    if (last) return;
  }
}

// Lets a change that has started finish, such as an order being placed, even
// if the reply is stopped meanwhile: Vercel may pause the server once the
// reply is over. After Stop no new one starts.
export function finishChanges(tools: ToolSet, signal?: AbortSignal): ToolSet {
  return Object.fromEntries(
    Object.entries(tools).map(([name, tool]) => {
      const { execute } = tool;
      if (!execute) return [name, tool];
      const run: typeof execute = (input, options) => {
        signal?.throwIfAborted();
        const result = execute(input, options);
        waitUntil(Promise.resolve(result).catch(() => {}));
        return result;
      };
      return [name, { ...tool, execute: run }];
    }),
  ) as ToolSet;
}

// Stops a reply. A change that has already started still finishes.
export async function stopReply(key: string) {
  const controller = running.get(key);
  if (controller) controller.abort();
  else await redis?.set(stopKey(key), 1, { ex: 60 });
}

// Whether the reply was saved
export async function hasReply(key: string) {
  return redis ? (await redis.exists(key)) > 0 : false;
}

// The parts of a reply after the ones the browser already has, then the new
// ones as they are saved, until the reply ends
export async function* readReply(
  key: string,
  received: number,
  signal: AbortSignal,
) {
  let position = 0;
  let toSkip = received;
  let heardAt = Date.now();

  while (redis && !signal.aborted && Date.now() - heardAt < GIVE_UP_MS) {
    const events = await redis.lrange<string>(key, position, -1);
    position += events.length;
    if (events.length > 0) heardAt = Date.now();

    for (const event of events) {
      if (event === DONE) {
        yield event;
        return;
      }
      if (event.startsWith("data: ") && toSkip > 0) toSkip--;
      else yield event;
    }
    await wait(READ_EVERY_MS);
  }
}

function logError(error: unknown) {
  console.error("Sugar's reply could not be saved.", error);
}
