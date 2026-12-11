import assert from "node:assert/strict";
import test from "node:test";

import { normalizeStrokes, resultForPad, shouldAutoScore } from "../lib/character-practice-pad";

const realShape = { strokes: ["M0 0 L1 1 Z"], medians: [[[0, 0], [1, 1]]] };

test("outlines alone or mismatched stroke data cannot enable grading", () => {
  for (const bad of [null, {}, { strokes: realShape.strokes }, { ...realShape, medians: [] }, { ...realShape, medians: [[[0, 0]]] }, { ...realShape, medians: [[[0, 0], [NaN, 4]]] }]) {
    assert.equal(normalizeStrokes(bad), null);
  }
  assert.deepEqual(normalizeStrokes(realShape), realShape);
});

test("watching, paper practice, and unloaded data cannot earn a writing grade", () => {
  assert.deepEqual(resultForPad("watch", true, 0, false), { misses: 0, assisted: false, graded: false });
  assert.deepEqual(resultForPad("memory", false, 2, true), { misses: 2, assisted: true, graded: false });
});

test("guided and hinted writing are marked as assisted; unprompted misses remain visible", () => {
  assert.deepEqual(resultForPad("trace", true, 0, false), { misses: 0, assisted: true, graded: true });
  assert.deepEqual(resultForPad("memory", true, 2, false), { misses: 2, assisted: false, graded: true });
  assert.deepEqual(resultForPad("memory", true, 0, true), { misses: 0, assisted: true, graded: true });
});

test("managed sessions submit only a completed, verified memory attempt", () => {
  assert.equal(shouldAutoScore(true, "memory", true, true), true);
  assert.equal(shouldAutoScore(false, "memory", true, true), false);
  assert.equal(shouldAutoScore(true, "trace", true, true), false);
  assert.equal(shouldAutoScore(true, "watch", true, true), false);
  assert.equal(shouldAutoScore(true, "memory", false, true), false);
  assert.equal(shouldAutoScore(true, "memory", true, false), false);
});
