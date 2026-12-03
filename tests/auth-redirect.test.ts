import assert from "node:assert/strict";
import test from "node:test";
import { getSafeAuthRedirect } from "../lib/auth-redirect";

test("getSafeAuthRedirect allows safe relative paths with query and hash", () => {
  assert.equal(getSafeAuthRedirect("/hsk-exams"), "/hsk-exams");
  assert.equal(
    getSafeAuthRedirect("/exam/hsk-1-h10901/start?ref=home#top"),
    "/exam/hsk-1-h10901/start?ref=home#top",
  );
  assert.equal(getSafeAuthRedirect(["/profile", "/ignored"]), "/profile");
});

test("getSafeAuthRedirect blocks external, protocol-relative, backslash, and control-char URLs", () => {
  assert.equal(getSafeAuthRedirect(undefined, "/profile"), "/profile");
  assert.equal(getSafeAuthRedirect("", "/profile"), "/profile");
  assert.equal(getSafeAuthRedirect("https://evil.example/phish"), "/");
  assert.equal(getSafeAuthRedirect("//evil.example/phish"), "/");
  assert.equal(getSafeAuthRedirect("/\\evil.example/phish"), "/");
  assert.equal(getSafeAuthRedirect("/profile\r\nSet-Cookie: a=b"), "/");
  assert.equal(getSafeAuthRedirect("javascript:alert(1)"), "/");
});
