import test from "node:test";
import assert from "node:assert/strict";
import { googleSignIn, waitingForSignIn } from "../src/auth/googleSignIn.ts";
import { readFileSync } from "node:fs";

test("native Google sign-in uses Mandario's registered callback and activates only the returned session", async () => {
  const { expo } = JSON.parse(
    readFileSync(new URL("../app.json", import.meta.url)),
  );
  let active;
  const error = await googleSignIn(async (options) => {
    assert.deepEqual(options, {
      strategy: "oauth_google",
      redirectUrl: expo.scheme + "://sso-callback",
    });
    return {
      createdSessionId: "example",
      setActive: async (value) => {
        active = value;
      },
    };
  });
  assert.equal(error, null);
  assert.deepEqual(active, { session: "example" });
});

test("Google sign-in shows feedback for loading, cancellation, and a rejected callback", async () => {
  assert.equal(
    await googleSignIn(async () => ({ authSessionResult: null })),
    waitingForSignIn,
  );
  assert.match(
    await googleSignIn(async () => ({ authSessionResult: { type: "cancel" } })),
    /cancelled/,
  );
  assert.match(
    await googleSignIn(async () => {
      throw { errors: [{ code: "invalid_redirect_url" }] };
    }),
    /return to Mandario/,
  );
});
