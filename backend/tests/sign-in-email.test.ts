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

function askForCode(email: string, ip?: string) {
  return fetch(`${origin}/api/auth/email-otp/send-verification-otp`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(ip && { "x-forwarded-for": ip }),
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

  test("sends one inbox 5 codes an hour, from any address", async () => {
    for (let n = 1; n <= 5; n++) {
      // The same inbox: capitals and +tags don't make it another one
      const email = n % 2 ? `Ana+${n}@example.com` : "ana@example.com";
      assert.equal((await askForCode(email, `203.0.113.${n}`)).status, 200);
    }

    const blocked = await askForCode("ana@example.com", "203.0.113.9");
    assert.equal(blocked.status, 429);
    assert.equal((await blocked.json()).code, "TOO_MANY_CODES");
    assert.equal(sent.length, 5);

    // Someone else still gets theirs
    assert.equal((await askForCode("ben@example.com")).status, 200);
  });

  test("sees through Gmail's dots and its other name", async () => {
    for (let n = 1; n <= 5; n++) {
      assert.equal((await askForCode("ana.cruz@gmail.com")).status, 200);
    }
    // The code still goes to the address as it was written
    assert.equal(sent[0]!.to, "ana.cruz@gmail.com");
    assert.equal((await askForCode("anacruz@googlemail.com")).status, 429);

    // Elsewhere, dots make another inbox
    for (const email of ["ana.cruz@example.com", "anacruz@example.com"]) {
      for (let n = 1; n <= 3; n++) {
        assert.equal((await askForCode(email)).status, 200);
      }
    }
  });

  test("refuses an email that's too long, without sending a code", async () => {
    const domain = `${"d".repeat(60)}.`.repeat(3) + "example.com";
    const email = (length: number) =>
      `${"a".repeat(length - domain.length - 1)}@${domain}`;

    const refused = await askForCode(email(255));
    assert.equal(refused.status, 400);
    assert.equal((await refused.json()).message, "Enter a valid email address.");
    assert.equal(sent.length, 0);
  });

  test("sends 30 codes an hour to one IP address", async () => {
    for (let n = 1; n <= 30; n++) {
      const { status } = await askForCode(`c${n}@example.com`, "203.0.113.1");
      assert.equal(status, 200);
    }

    // Turned away without using up one of Ana's codes
    for (let n = 1; n <= 6; n++) {
      const { status } = await askForCode("ana@example.com", "203.0.113.1");
      assert.equal(status, 429);
    }
    assert.equal(
      (await askForCode("ana@example.com", "203.0.113.2")).status,
      200,
    );
  });
});
