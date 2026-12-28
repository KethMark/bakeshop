// The sign-in code email, against a stand-in for Resend
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, beforeEach, describe, test } from "node:test";

import { origin, startApi } from "./helpers.js";

let sent: { to: string; subject: string }[] = [];
let resendAnswer: "ok" | "error" | "stalls" = "ok";

const resend = createServer(async (req, res) => {
  let text = "";
  for await (const chunk of req) text += chunk;
  if (resendAnswer === "stalls") return;
  if (resendAnswer === "ok") sent.push(JSON.parse(text));
  res.writeHead(resendAnswer === "ok" ? 200 : 500, {
    "content-type": "application/json",
  });
  res.end("{}");
});
await new Promise<void>((resolve) => resend.listen(0, "127.0.0.1", resolve));

startApi({
  RESEND_API_KEY: "re_test",
  RESEND_API_URL: `http://127.0.0.1:${(resend.address() as AddressInfo).port}`,
});

beforeEach(() => {
  sent = [];
  resendAnswer = "ok";
});
after(() => {
  resend.closeAllConnections();
  resend.close();
});

function askForCode(email: string) {
  return fetch(`${origin}/api/auth/email-otp/send-verification-otp`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: process.env["FRONTEND_ORIGIN"] ?? "http://localhost:3000",
    },
    body: JSON.stringify({ email, type: "sign-in" }),
  });
}

describe("POST /api/auth/email-otp/send-verification-otp", () => {
  test("emails the code", async () => {
    const response = await askForCode("ana@example.com");

    assert.equal(response.status, 200);
    assert.equal(sent.length, 1);
    assert.equal(sent[0]!.to, "ana@example.com");
    assert.match(sent[0]!.subject, /^\d{6} is your Whiskly sign-in code$/);
  });

  test("answers with an error when the email fails, then works again", async () => {
    resendAnswer = "error";
    const failed = await askForCode("ana@example.com");
    assert.equal(failed.status, 502);
    assert.equal((await failed.json()).code, "EMAIL_NOT_SENT");

    resendAnswer = "ok";
    assert.equal((await askForCode("ana@example.com")).status, 200);
    assert.equal(sent.length, 1);
  });

  test("gives up on a send that stalls", { timeout: 20_000 }, async () => {
    resendAnswer = "stalls";
    assert.equal((await askForCode("ana@example.com")).status, 502);
  });
});
