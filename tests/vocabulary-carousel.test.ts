import assert from "node:assert/strict";
import test from "node:test";
import {
  carouselDrag, carouselPalette, carouselPose, carouselRadius, carouselStep, carouselWindow, wrappedOffset,
} from "../lib/vocabulary-carousel";
import { themeForLevel } from "../components/vocabulary/vocabulary-theme";

test("one web/native carousel window deduplicates short decks and wraps around either end", () => {
  for (const count of [1, 2, 3, 5, 7, 12, 2428]) {
    const deck = Array.from({ length: count }, (_, i) => "w" + i);
    for (const current of [0, count - 1]) {
      const slots = carouselWindow(deck, current);
      assert.equal(new Set(slots.map(v => v.item)).size, Math.min(count, 7));
      assert.equal(slots.filter(v => Math.abs(wrappedOffset(v.index - current, count)) < 2.55).length, Math.min(count, 5));
    }
  }
  assert.equal(wrappedOffset(11, 12), -1);
  assert.equal(wrappedOffset(-11, 12), 1);
});

test("web shelf rotation, tablet/phone radius, receding edges and elapsed-time easing are shared", () => {
  const radius = carouselRadius(356, true);
  assert.equal(radius, 356 * 0.69);
  assert.equal(carouselRadius(500, false), 500 * 0.74);
  assert.equal(carouselRadius(800, false), 520);
  const center = carouselPose(0, radius, true);
  assert.deepEqual([center.x, center.z, center.scale, center.zIndex, center.opacity], [0, 0, 1, 100, 1]);
  const right = carouselPose(1, radius, true);
  const left = carouselPose(-1, radius, true);
  assert.equal(right.angle, 42);
  assert.equal(right.x, -left.x);
  assert.equal(right.z, left.z);
  assert.ok(right.z < 0 && right.scale === 0.82);
  assert.equal(carouselPose(1, radius, false).scale, 1);
  assert.equal(carouselPose(3, radius, true).opacity, 0);
  assert.equal(carouselDrag(-89, 356), 0.5);
  assert.equal(carouselDrag(800, 356), -0.9);
  assert.equal(carouselStep(0, 1, 9, 1 / 60, true), 1 - Math.exp(-18 / 60));
  assert.equal(carouselStep(0, 8, 9, 1 / 60, false), Math.exp(-5.2 / 60) - 1);
  assert.equal(carouselStep(-0.9999, 8, 9, 1 / 60, false), 8);
});

test("the studio keeps the original web gradients for each shared HSK palette", () => {
  const jade = themeForLevel(1);
  assert.equal(jade.bg, "radial-gradient(circle at 86% 16%, rgba(52, 211, 153, 0.34), transparent 54%), linear-gradient(135deg, #0d3a2f 0%, #0f1822 100%)");
  for (let level = 1; level <= 6; level++) {
    const { accent, start, end } = carouselPalette(level);
    const theme = themeForLevel(level);
    assert.equal(theme.accent, accent);
    assert.ok(theme.bg.includes(start) && theme.bg.includes(end));
  }
});
