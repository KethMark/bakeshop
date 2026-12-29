// The contact form's daily limit
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { request, signIn, startApi } from "./helpers.js";

startApi();

function sendConcern(cookie: string, message: string) {
  const form = new FormData();
  form.append("topic", "Other");
  form.append("order", "");
  form.append("message", message);
  form.append("source", "form");
  return request("/concerns", { method: "POST", cookie, body: form });
}

describe("POST /concerns", () => {
  test("takes 5 messages per account a day", async () => {
    const cookie = await signIn();
    // A message the form turns down doesn't count
    assert.equal((await sendConcern(cookie, "Short")).status, 422);

    for (let sent = 1; sent <= 5; sent++) {
      const { status } = await sendConcern(cookie, `Message number ${sent}`);
      assert.equal(status, 201);
    }

    const blocked = await sendConcern(cookie, "Message number 6");
    assert.equal(blocked.status, 429);
    assert.match(blocked.body.message, /tomorrow/);
    assert.equal((await request("/concerns/mine", { cookie })).body.length, 5);

    const other = await signIn("Someone Else");
    assert.equal((await sendConcern(other, "My first message")).status, 201);
  });
});
