import assert from "node:assert/strict";
import test from "node:test";
import { advanceDepth, depthPose, wrapLevel } from "../src/features/hsk/depthMotion.ts";

test("HSK books wrap around the shared web depth positions", () => {
  assert.deepEqual(depthPose(0, -6), depthPose(0, 0));
  assert.equal(wrapLevel(-1), 5);
  assert.equal(depthPose(0, 0).x, 73);
  assert.equal(depthPose(1, 0).scale, .72);
  assert.equal(depthPose(0, .5).opacity, .5);
  assert.ok(depthPose(0, 0).layer > depthPose(1, 0).layer);
});

test("HSK level movement uses elapsed time and snaps under reduced motion", () => {
  const partial = advanceDepth(0, 1, 16, false);
  assert.ok(partial > 0 && partial < 1);
  assert.ok(Math.abs(advanceDepth(partial, 1, 16, false) - advanceDepth(0, 1, 32, false)) < 1e-10);
  assert.equal(advanceDepth(0, 1, 16, true), 1);
});
