// What a chat may contain before it's sent to Claude, who is paid for all of it
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, beforeEach, describe, test } from "node:test";

import { db, request, signIn, startApi } from "./helpers.js";

const { checkSugarMessages, MAX_CHAT_CHARS } = await import(
  "../src/validators/sugar.validator.js"
);

// Claude: only counts what reaches it
let claudeCalls = 0;
const claude = createServer((req, res) => {
  claudeCalls++;
  req.resume();
  res.writeHead(400, { "content-type": "application/json" });
  res.end('{"type":"error","error":{"type":"invalid_request_error","message":"Test"}}');
});
await new Promise<void>((resolve) => claude.listen(0, "127.0.0.1", resolve));
after(() => claude.close());
beforeEach(() => {
  claudeCalls = 0;
});

startApi({
  ANTHROPIC_API_KEY: "test",
  ANTHROPIC_BASE_URL: `http://127.0.0.1:${(claude.address() as AddressInfo).port}/v1`,
});

const user = (...parts: unknown[]) => ({ id: "1", role: "user", parts });
const text = (length: number) => ({ type: "text", text: "a".repeat(length) });
const photo = (url: string, mediaType = "image/webp") => ({
  type: "file",
  mediaType,
  url,
});
const status = (...messages: unknown[]) =>
  checkSugarMessages(messages, { guest: false })?.status ?? 200;
// Different photos, so each one counts
let made = 0;
const photos = (count: number) =>
  Array.from({ length: count }, () => {
    const data = Buffer.from(`photo ${++made}`).toString("base64");
    return photo(`data:image/webp;base64,${data}`);
  });
const reply = { id: "2", role: "assistant", parts: [text(5)] };

describe("checkSugarMessages", () => {
  test("lets a normal chat with photos through", () => {
    // Photos aren't counted as text
    const large = photo(`data:image/webp;base64,${"A".repeat(3_000_000)}`);
    assert.equal(status(user(text(200), large)), 200);
    assert.equal(status(user(text(MAX_CHAT_CHARS - 1000))), 200);
  });

  test("refuses too much text, wherever it is", () => {
    assert.equal(status(user(text(MAX_CHAT_CHARS))), 413);
    const half = text(MAX_CHAT_CHARS / 2);
    assert.equal(status(user(half), user(half)), 413);
    assert.equal(
      status({
        id: "2",
        role: "assistant",
        parts: [{ type: "tool-getMenu", output: "a".repeat(MAX_CHAT_CHARS) }],
      }),
      413,
    );
  });

  test("counts text marked as a photo anywhere but in a user's message", () => {
    const hidden = photo(`data:image/webp;base64,${"A".repeat(MAX_CHAT_CHARS)}`);
    assert.equal(status(user(hidden)), 200);
    for (const message of [
      {
        id: "2",
        role: "assistant",
        parts: [{ type: "tool-getMenu", output: { content: [hidden] } }],
      },
      { id: "2", role: "assistant", parts: [hidden] },
      user({ type: "steering-message", parts: [hidden] }),
      { ...user(text(5)), metadata: hidden },
    ]) {
      assert.equal(status(user(text(5)), message, user(text(5))), 413);
    }
  });

  test("allows 10 photos in one chat, wherever they are", () => {
    assert.equal(status(user(...photos(8)), reply, user(...photos(2))), 200);
    assert.deepEqual(
      checkSugarMessages(
        [user(...photos(6)), reply, user(...photos(5)), reply, user(text(5))],
        { guest: false },
      ),
      {
        status: 413,
        body: {
          message: "This chat has 10 photos. Start a new chat to send more.",
          tooLong: true,
        },
      },
    );
  });

  test("refuses links and files that aren't photos", () => {
    const pdf = "data:application/pdf;base64,AAAA";
    const image = "data:image/png;base64,AAAA";
    for (const part of [
      photo("https://example.com/cake.png", "image/png"),
      photo(pdf, "application/pdf"),
      photo(pdf, "image/png"),
      photo(image, "application/pdf"),
      { ...photo(image), providerReference: { anthropic: "file_1" } },
      { ...photo(pdf, "application/pdf"), type: "reasoning-file" },
      // A message inside a message
      { type: "steering-message", parts: [photo(pdf, "application/pdf")] },
    ]) {
      assert.equal(status(user(part)), 422, JSON.stringify(part));
    }
  });

  test("refuses anything that isn't a chat", () => {
    for (const messages of [undefined, null, "hello", {}, []]) {
      assert.equal(checkSugarMessages(messages, { guest: false })?.status, 422);
    }
  });
});

describe("POST /sugar", () => {
  test("turns down a chat that's too long", async () => {
    const { status, body } = await request("/sugar", {
      method: "POST",
      cookie: await signIn(),
      body: { messages: [user(text(MAX_CHAT_CHARS))] },
    });
    assert.equal(status, 413);
    assert.match(body.message, /Start a new chat/);
    assert.equal(body.tooLong, true);
  });

  test("turns down a request without a chat", async () => {
    assert.equal((await request("/sugar", { method: "POST" })).status, 422);
  });
});

describe("photos in the chat", () => {
  const send = (cookie: string | undefined, ...messages: unknown[]) =>
    request("/sugar", {
      method: "POST",
      body: { messages },
      ...(cookie && { cookie }),
    });
  const left = async (cookie?: string) =>
    (await request("/sugar/photos", cookie ? { cookie } : {})).body.left;

  test("a guest is asked to sign in, but can send text", async () => {
    const refused = await send(undefined, user(text(5), ...photos(1)));
    assert.equal(refused.status, 401);
    assert.deepEqual(refused.body, {
      message: "Sign in to send photos.",
      signIn: true,
    });
    // Also when the photo is in an older message
    const older = await send(undefined, user(...photos(1)), reply, user(text(5)));
    assert.equal(older.status, 401);
    assert.equal(claudeCalls, 0);

    assert.equal((await send(undefined, user(text(5)))).status, 200);
    assert.equal(claudeCalls, 1);
  });

  test("a customer can send 10 a day, and text after that", async () => {
    const cookie = await signIn();
    assert.equal(await left(cookie), 10);
    const first = user(...photos(8));
    assert.equal((await send(cookie, first)).status, 200);
    assert.equal(await left(cookie), 2);

    // Too many together: none of them is counted
    const tooMany = await send(cookie, user(...photos(3)));
    assert.equal(tooMany.status, 429);
    assert.deepEqual(tooMany.body, {
      message: "You can send up to 10 photos a day. You have 2 left today.",
      photosLeft: 2,
    });

    const second = user(...photos(2));
    assert.equal((await send(cookie, first, reply, second)).status, 200);
    assert.equal(await left(cookie), 0);

    const eleventh = await send(cookie, user(...photos(1)));
    assert.equal(eleventh.status, 429);
    assert.match(eleventh.body.message, /^You've sent 10 photos today\. /);

    // Text still works, and Try again sends the same photos again
    assert.equal((await send(cookie, user(text(5)))).status, 200);
    assert.equal((await send(cookie, first, reply, second)).status, 200);
    assert.equal(claudeCalls, 4);

    // Another customer isn't affected
    assert.equal(await left(await signIn("Someone Else")), 10);
  });

  test("messages sent at the same moment share the limit", async () => {
    const cookie = await signIn();
    const sent = await Promise.all(
      Array.from({ length: 4 }, () => send(cookie, user(...photos(5)))),
    );
    assert.ok(sent.filter(({ status }) => status === 200).length <= 2);
    assert.ok(claudeCalls <= 2);
  });

  test("an admin has no daily limit", async () => {
    const cookie = await signIn("Shop Admin");
    await db.orm.public.User.where({ name: "Shop Admin" }).update({ role: "ADMIN" });
    for (let n = 0; n < 2; n++) {
      assert.equal((await send(cookie, user(...photos(8)))).status, 200);
    }
    assert.equal(await left(cookie), null);
    assert.equal((await send(cookie, user(...photos(11)))).status, 413);
  });
});
