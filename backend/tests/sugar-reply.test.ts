// Picking up and stopping Sugar's replies, against stand-ins for Claude and
// Upstash Redis
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createServer, type RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import { after, beforeEach, describe, test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";

import pg from "pg";

import {
  addProduct,
  origin,
  request,
  signIn,
  startApi,
  testDatabaseUrl,
} from "./helpers.js";

async function listen(handler: RequestListener) {
  const server = createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  after(() => {
    server.closeAllConnections();
    server.close();
  });
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

async function readBody(req: AsyncIterable<Buffer>) {
  let text = "";
  for await (const chunk of req) text += chunk;
  return JSON.parse(text);
}

const { REPLY_CALLS_PER_MINUTE } = await import(
  "../src/services/sugar-rate-limit.service.js"
);

// Redis: the few commands the API uses
const store = new Map<string, unknown>();
const expiry = new Map<string, number>();

function run([name, key, ...args]: string[]): unknown {
  switch (name!.toLowerCase()) {
    case "rpush": {
      const list = [...((store.get(key!) as string[]) ?? []), ...args];
      store.set(key!, list);
      return list.length;
    }
    case "lrange":
      return ((store.get(key!) as string[]) ?? []).slice(Number(args[0]));
    case "llen":
      return ((store.get(key!) as string[]) ?? []).length;
    case "exists":
      return store.has(key!) ? 1 : 0;
    case "expire":
      expiry.set(key!, Number(args[0]));
      return 1;
    case "set":
      store.set(key!, args[0]);
      return "OK";
    case "get":
      return store.get(key!) ?? null;
    case "del":
      return [key!, ...args].filter((k) => store.delete(k)).length;
  }
  throw new Error(`Unexpected command ${name}`);
}

// The next saves to fail: "before" they're done, or "after", when only the
// answer is lost
let failingSaves: ("before" | "after")[] = [];

const redisUrl = await listen(async (req, res) => {
  const body = await readBody(req);
  const failing =
    JSON.stringify(body).includes("tool-output-available") &&
    failingSaves.shift();
  if (failing) {
    if (failing === "after")
      for (const command of body) run(command.map(String));
    res.destroy();
    return;
  }
  const answer = (command: string[]) => ({
    result: run(command.map(String)),
  });
  res.writeHead(200, { "content-type": "application/json" });
  res.end(
    JSON.stringify(req.url === "/pipeline" ? body.map(answer) : answer(body)),
  );
});

// Claude: adds product 1, then product 2, then says so, taking its time
let claudeCalls = 0;

const claudeUrl = await listen(async (req, res) => {
  const { messages } = await readBody(req);
  claudeCalls++;
  const added = JSON.stringify(messages).split('"tool_result"').length - 1;
  const block =
    added < 2
      ? {
          start: { type: "tool_use", id: `add${added + 1}`, name: "addToCart", input: {} },
          delta: {
            type: "input_json_delta",
            partial_json: JSON.stringify({ productId: added + 1, quantity: 2 }),
          },
          stop: "tool_use",
        }
      : {
          start: { type: "text", text: "" },
          delta: { type: "text_delta", text: "Both are in your cart." },
          stop: "end_turn",
        };
  const send = (event: { type: string }) =>
    res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);

  await wait(600);
  res.writeHead(200, { "content-type": "text/event-stream" });
  send({
    type: "message_start",
    message: {
      id: `msg${claudeCalls}`,
      type: "message",
      role: "assistant",
      model: "claude-opus-5-5",
      content: [],
      stop_reason: null,
      usage: { input_tokens: 1, output_tokens: 1 },
    },
  } as { type: string });
  send({ type: "content_block_start", index: 0, content_block: block.start } as { type: string });
  send({ type: "content_block_delta", index: 0, delta: block.delta } as { type: string });
  send({ type: "content_block_stop", index: 0 } as { type: string });
  send({
    type: "message_delta",
    delta: { stop_reason: block.stop },
    usage: { output_tokens: 1 },
  } as { type: string });
  send({ type: "message_stop" });
  res.end();
});

// Vercel: may pause the server once nothing passed to waitUntil is running.
// Counts what still is.
let keptAlive = 0;

const vercelUrl = await listen((req, res) => {
  keptAlive += req.url === "/start" ? 1 : -1;
  res.end();
});

const vercelContext = `
  const tell = (path) => fetch("${vercelUrl}" + path);
  globalThis[Symbol.for("@vercel/request-context")] = {
    get: () => ({
      waitUntil: (promise) => {
        const told = tell("/start");
        promise.finally(() => told).finally(() => tell("/end"));
      },
    }),
  };`;

startApi({
  NODE_OPTIONS: `--import=data:text/javascript,${encodeURIComponent(vercelContext)}`,
  ANTHROPIC_API_KEY: "test",
  ANTHROPIC_BASE_URL: `${claudeUrl}/v1`,
  UPSTASH_REDIS_REST_URL: redisUrl,
  UPSTASH_REDIS_REST_TOKEN: "test",
});

let cookie: string;

beforeEach(async () => {
  store.clear();
  expiry.clear();
  failingSaves = [];
  claudeCalls = 0;
  cookie = await signIn();
  await addProduct({ name: "Pandan", price: "100", stock: 20 });
  await addProduct({ name: "Ube", price: "100", stock: 20 });
});

const newReplyId = () => randomBytes(16).toString("hex");

type Part = { type: string; toolCallId?: string; delta?: string };

function parse(text: string): Part[] {
  return text
    .split("\n\n")
    .filter((event) => event.startsWith("data: {"))
    .map((event) => JSON.parse(event.slice(6)));
}

// Asks for both products, and drops the connection after the first is added
// unless told to stay
async function ask(
  replyId: string,
  { stay = false, previousReplyId }: { stay?: boolean; previousReplyId?: string } = {},
) {
  const connection = new AbortController();
  const response = await fetch(`${origin}/api/v1/sugar`, {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({
      replyId,
      previousReplyId,
      messages: [
        {
          id: "1",
          role: "user",
          parts: [{ type: "text", text: "Add 2 Pandan and 2 Ube" }],
        },
      ],
    }),
    signal: connection.signal,
  });
  assert.equal(response.status, 200);

  let text = "";
  const decoder = new TextDecoder();
  for await (const chunk of response.body!) {
    text += decoder.decode(chunk, { stream: true });
    if (!stay && text.includes("tool-output-available")) break;
  }
  connection.abort();
  return parse(text);
}

const resume = async (replyId: string, received: number, as: string | undefined = cookie) => {
  const { status, body } = await request(
    `/sugar/replies/${replyId}?received=${received}`,
    { cookie: as },
  );
  return { status, parts: status === 200 ? parse(body) : [] };
};

const stop = (replyId: string) =>
  request(`/sugar/replies/${replyId}`, { method: "DELETE", cookie });

async function cart() {
  const { body } = await request("/cart", { cookie });
  return Object.fromEntries(
    body.map((item: { product: { name: string }; quantity: number }) => [
      item.product.name,
      item.quantity,
    ]),
  );
}

describe("a lost connection", () => {
  test("Sugar finishes the reply, and the browser gets the rest of it", async () => {
    const replyId = newReplyId();
    const seen = await ask(replyId);
    assert.ok(!seen.some((part) => part.type === "finish"));

    const { status, parts } = await resume(replyId, seen.length);
    assert.equal(status, 200);

    const all = [...seen, ...parts];
    assert.equal(all.filter((part) => part.type === "start").length, 1);
    assert.deepEqual(
      all
        .filter((part) => part.type === "tool-output-available")
        .map((part) => part.toolCallId),
      ["add1", "add2"],
    );
    assert.equal(
      all.map((part) => (part.type === "text-delta" ? part.delta : "")).join(""),
      "Both are in your cart.",
    );
    assert.equal(all.at(-1)!.type, "finish");
    // Each once: asking again would have made it 4
    assert.deepEqual(await cart(), { Pandan: 2, Ube: 2 });
    assert.equal(claudeCalls, 3);
  });

  test("the reply can be picked up long after it finished", async () => {
    const replyId = newReplyId();
    const seen = await ask(replyId);
    await wait(4000);

    const { parts } = await resume(replyId, seen.length);
    assert.equal(parts.at(-1)!.type, "finish");
    assert.equal(expiry.get([...store.keys()][0]!), 60 * 60);
  });

  test("a failed save is tried again, and nothing is saved twice", async () => {
    for (const failing of [["before", "before"], ["after"]] as const) {
      const replyId = newReplyId();
      failingSaves = [...failing];
      const seen = await ask(replyId, { stay: true });
      await wait(2500);
      assert.equal(failingSaves.length, 0);

      const { parts } = await resume(replyId, 0);
      assert.deepEqual(parts, seen);
    }
  });

  test("a message that arrives twice runs once", async () => {
    const replyId = newReplyId();
    const [first, second] = await Promise.all([
      ask(replyId, { stay: true }),
      wait(1000).then(() => ask(replyId, { stay: true })),
    ]);

    assert.deepEqual(second, first);
    assert.deepEqual(await cart(), { Pandan: 2, Ube: 2 });
    assert.equal(claudeCalls, 3);
  });

  test("only the account that asked can read the reply", async () => {
    const replyId = newReplyId();
    await ask(replyId, { stay: true });

    assert.equal((await resume(replyId, 0, await signIn("Someone Else"))).status, 204);
    assert.equal((await request(`/sugar/replies/${replyId}`)).status, 204);
    assert.equal((await resume(replyId, 0)).status, 200);
  });

  test("answers 204 for a reply that isn't there", async () => {
    assert.equal((await resume(newReplyId(), 0)).status, 204);
    assert.equal((await resume("not-an-id", 0)).status, 204);
  });

  test("the next message deletes the reply before it", async () => {
    const [first, second] = [newReplyId(), newReplyId()];
    await ask(first, { stay: true });
    await ask(second, { stay: true, previousReplyId: first });

    assert.equal((await resume(first, 0)).status, 204);
    assert.equal((await resume(second, 0)).status, 200);
  });
});

describe("Stop", () => {
  test("ends the reply on the server before its next change", async () => {
    const replyId = newReplyId();
    await ask(replyId);
    assert.equal((await stop(replyId)).status, 204);
    await wait(3000);

    assert.deepEqual(await cart(), { Pandan: 2 });
    assert.equal((await resume(replyId, 0)).status, 204);
    assert.equal(store.size, 0);
  });

  test("keeps the server running until a change that has started is saved", async () => {
    const database = new pg.Client({ connectionString: testDatabaseUrl });
    await database.connect();
    try {
      // Makes the first change wait
      await database.query("BEGIN");
      await database.query('LOCK TABLE "CartItem" IN ACCESS EXCLUSIVE MODE');
      const replyId = newReplyId();
      const asking = ask(replyId, { stay: true });
      await wait(1500);
      await stop(replyId);
      await asking;
      await wait(1500);
      assert.equal(keptAlive, 1);

      await database.query("COMMIT");
      await wait(1000);
      assert.deepEqual(await cart(), { Pandan: 2 });
      assert.equal(keptAlive, 0);
    } finally {
      await database.end();
    }
  });

  test("reaches a reply that another server is writing", async () => {
    const replyId = newReplyId();
    const asking = ask(replyId, { stay: true });
    await wait(300);
    // What the other server would leave in Redis
    store.set(`${[...store.keys()][0]}:stop`, "1");
    await asking;

    assert.ok(claudeCalls < 3);
    assert.notDeepEqual(await cart(), { Pandan: 2, Ube: 2 });
  });
});

test("picking up and stopping have a limit of their own", async () => {
  const calls = await Promise.all(
    Array.from({ length: REPLY_CALLS_PER_MINUTE + 1 }, () =>
      stop(newReplyId()),
    ),
  );
  assert.equal(calls.filter(({ status }) => status === 429).length, 1);
  assert.equal((await resume(newReplyId(), 0)).status, 429);

  // Another account isn't affected
  cookie = await signIn("Someone Else");
  assert.equal((await stop(newReplyId())).status, 204);
});

test("picking up and stopping don't count as messages", async () => {
  for (let i = 0; i < 12; i++) await stop(newReplyId());
  for (let i = 0; i < 12; i++) await resume(newReplyId(), 0);

  assert.equal((await ask(newReplyId(), { stay: true })).at(-1)!.type, "finish");
});
