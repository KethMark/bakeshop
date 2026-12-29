import "dotenv/config";
import { Redis } from "@upstash/redis";

// Upstash Redis, reached over HTTPS so it suits Vercel functions. Vercel's
// Upstash integration names the variables KV_REST_API_*. Without them (local
// development and tests) there is no cache and requests read the database.
const url = process.env["UPSTASH_REDIS_REST_URL"] ?? process.env["KV_REST_API_URL"];
const token = process.env["UPSTASH_REDIS_REST_TOKEN"] ?? process.env["KV_REST_API_TOKEN"];

// One quick retry at most, so an outage falls back to the database quickly
// instead of holding the request through the client's default retries
export const redis =
  url && token
    ? new Redis({ url, token, retry: { retries: 1, backoff: () => 50 } })
    : null;

// Never retries, for commands that would do their work twice, such as adding
// to a list. The caller checks what went through and tries again itself.
export const redisOnce =
  url && token ? new Redis({ url, token, retry: false }) : null;
