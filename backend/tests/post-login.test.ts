import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { db, origin, signIn, startApi } from "./helpers.js";

startApi();

const frontend = process.env["FRONTEND_ORIGIN"] ?? "http://localhost:3000";

// Where /post-login sends the browser
async function redirectFor(next: string | null, cookie?: string) {
  const query = next === null ? "" : `?next=${encodeURIComponent(next)}`;
  const response = await fetch(`${origin}/post-login${query}`, {
    headers: cookie ? { cookie } : {},
    redirect: "manual",
  });
  assert.equal(response.status, 302);
  return response.headers.get("location");
}

describe("GET /post-login", () => {
  test("sends a customer home without a next page", async () => {
    assert.equal(await redirectFor(null, await signIn()), `${frontend}/`);
  });

  test("sends a customer back to the page they signed in from", async () => {
    assert.equal(
      await redirectFor("/products/12?from=sugar", await signIn()),
      `${frontend}/products/12?from=sugar`,
    );
  });

  test("never sends a customer to another site", async () => {
    const cookie = await signIn();
    for (const next of ["https://evil.example/", "//evil.example/", "http://"]) {
      assert.equal(await redirectFor(next, cookie), `${frontend}/`);
    }
    // Paths on the shop's own site that look like another site's address
    for (const next of [
      "/.//evil.example/",
      "/x/..//evil.example/",
      "/.\\\\evil.example/",
    ]) {
      const location = await redirectFor(next, cookie);
      assert.equal(new URL(location!, frontend).origin, frontend, next);
    }
  });

  test("sends staff to their own pages whatever the next page", async () => {
    const cookie = await signIn("Shop Admin");
    await db.orm.public.User.where({ name: "Shop Admin" }).update({ role: "ADMIN" });

    assert.equal(await redirectFor("/products/12", cookie), `${frontend}/admin`);
  });

  test("sends a signed-out visitor to sign in", async () => {
    assert.equal(await redirectFor("/products/12"), `${frontend}/login`);
  });
});
