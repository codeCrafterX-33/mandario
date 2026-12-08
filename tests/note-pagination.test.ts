import assert from "node:assert/strict";
import { test } from "node:test";
import { noteSwipeDirection, paginateNote } from "../lib/note-pagination";

test("note pagination preserves every character, including Chinese, emoji and blank lines", () => {
  const content = "你好 👨‍👩‍👧 Mandarin words\n\n".repeat(100);
  const pages = paginateNote(content, text => Array.from(text).length <= 80);
  assert.equal(pages.join(""), content);
  assert.ok(pages.length > 1);
  assert.ok(pages.every(page => Array.from(page).length <= 80 && page.length > 0));
});
test("note pagination respects line capacity and handles short and empty notes", () => {
  const content = "\n".repeat(100);
  const pages = paginateNote(content, text => text.split("\n").length <= 10);
  assert.equal(pages.join(""), content);
  assert.ok(pages.every(page => page.split("\n").length <= 10));
  assert.deepEqual(paginateNote("Short note", () => true), ["Short note"]);
  assert.deepEqual(paginateNote("", () => true), [""]);
});

test("note swipes distinguish forward, backward, taps and vertical scrolling", () => {
  const start = { x: 100, y: 100 };
  assert.equal(noteSwipeDirection(start, { x: 20, y: 110 }), 1);
  assert.equal(noteSwipeDirection(start, { x: 180, y: 110 }), -1);
  assert.equal(noteSwipeDirection(start, { x: 120, y: 100 }), 0);
  assert.equal(noteSwipeDirection(start, { x: 20, y: 180 }), 0);
});
