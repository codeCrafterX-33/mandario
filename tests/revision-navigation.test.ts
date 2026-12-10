import assert from "node:assert/strict";
import { test } from "node:test";
import { revisionBookHref, revisionReturnLink } from "../lib/revision-navigation";

const slug = "your-first-hello";

test("revision links retain the lesson activity or study notes page they came from", () => {
  for (const [href, label] of [
    ["/learn/your-first-hello?activity=words", "Back to lesson"],
    ["/profile/notes?lesson=your-first-hello&page=2", "Back to study notes"],
    ["/profile/notes/12345678-1234-1234-1234-123456789012", "Back to study note"],
  ]) {
    const url = new URL(revisionBookHref(slug, href), "https://example.test");
    assert.deepEqual(revisionReturnLink(slug, url.searchParams.get("returnTo") ?? undefined), { href, label });
  }
});

test("revision uses its shelf fallback without a recognized return destination", () => {
  for (const value of [
    undefined,
    ["/profile/notes", "/learn/your-first-hello"],
    "https://example.test/profile/notes",
    "//example.test/profile/notes",
    "/\\example.test/profile/notes",
    "//[invalid/profile/notes",
    "/learn/at-the-fruit-market",
    "/profile/notes/%2Fadmin",
  ]) {
    assert.equal(revisionReturnLink(slug, value), null);
  }
});
