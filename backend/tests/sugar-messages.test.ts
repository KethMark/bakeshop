// What a chat may contain before it's sent to Claude, who is paid for all of it
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { request, signIn, startApi } from "./helpers.js";

const { checkSugarMessages, MAX_CHAT_CHARS } = await import(
  "../src/validators/sugar.validator.js"
);

startApi();

const user = (...parts: unknown[]) => ({ id: "1", role: "user", parts });
const text = (length: number) => ({ type: "text", text: "a".repeat(length) });
const photo = (url: string, mediaType = "image/webp") => ({
  type: "file",
  mediaType,
  url,
});
const status = (...messages: unknown[]) =>
  checkSugarMessages(messages)?.status ?? 200;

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
      assert.equal(checkSugarMessages(messages)?.status, 422);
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
