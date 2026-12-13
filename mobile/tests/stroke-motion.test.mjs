import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { matchStroke, strokeMotion } from "../src/features/characters/strokeMatch.ts";

test("人 uses published stroke directions, brush radius and web duration", () => {
  const data = JSON.parse(readFileSync(new URL("../../public/character-lab/strokes/4eba.json", import.meta.url)));
  for (const points of data.medians) {
    const { start, length, distances, duration } = strokeMotion(points);
    assert.ok(Math.abs(Math.hypot(start[0] - points[0][0], start[1] - points[0][1]) - 100) < 0.001);
    assert.equal(distances.at(-1), length);
    assert.equal(duration, (length + 600) / 2.7);
    assert.ok(matchStroke(points, points));
    assert.equal(matchStroke([...points].reverse(), points), false);
  }
  assert.equal(
    matchStroke(
      [
        [10, 10],
        [10, 10],
      ],
      [
        [10, 10],
        [45, 50],
      ],
    ),
    false,
  );
  assert.equal(
    matchStroke(
      [
        [45, 50],
        [10, 10],
      ],
      [
        [10, 10],
        [45, 50],
      ],
    ),
    false,
  );
});
