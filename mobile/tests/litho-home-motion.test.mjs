import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const shapes = JSON.parse(readFileSync(new URL("../src/features/home/glyphPoints.json", import.meta.url), "utf8"));
const scene = (motion, scroll = 0, elapsed = 2, reduced = false) =>
  motion.homeParticleScene({ scroll, elapsed, width: 390, height: 820, range: 2132, maxScroll: 2500, reduced });
const near = (a, b, tolerance = 0.001) => assert.ok(Math.abs(a - b) < tolerance, `${a} should be near ${b}`);

test("native restores upright glyph points rather than drawing the stored font coordinates upside-down", async () => {
  const motion = await import("../src/features/home/lithoMotion.ts");
  const frame = scene(motion);
  const calm = { ...frame, roll: 0, yaw: 0, elapsed: 0, reduced: true };
  const center = motion.projectHomeParticle(calm, 150, 123, 150, 123, [0,0,0,0]);
  const higher = motion.projectHomeParticle(calm, 150, 178, 150, 178, [0,0,0,0]);
  assert.ok(higher[1] < center[1]);
  assert.ok(shapes.every(points => points.length === shapes[0].length && points.length > 1000));
});

test("portrait home eases its camera from 24 to 12 and gently moves at rest", async () => {
  const motion = await import("../src/features/home/lithoMotion.ts");
  const start = scene(motion, 0, 0);
  const idle = scene(motion, 0, 1.8);
  near(start.cameraZ, 24);
  near(idle.cameraZ, 12);
  near(idle.width / 2, 195);
  assert.ok(idle.roll !== 0 && idle.yaw !== 0);
  near(idle.roll, Math.sin(-1.8 * 0.45) * 0.1);
  assert.ok(idle.cameraZ < scene(motion, 0, 0.9).cameraZ);
});

test("shared Home normalization settles glyphs at 2.6 screens and travels for another sixth", async () => {
  const { homeScrollProgress, HOME_MORPH_HEIGHTS } = await import("../src/features/home/lithoMotion.ts");
  const range = 820 * HOME_MORPH_HEIGHTS;
  assert.deepEqual(homeScrollProgress(1066, range, 3300), {progress:0.5, travel:3 / 7});
  assert.deepEqual(homeScrollProgress(range, range, 3300), {progress:1, travel:6 / 7});
  assert.deepEqual(homeScrollProgress(8000, range, 3300), {progress:1, travel:1});
  assert.deepEqual(homeScrollProgress(600, 600, 600), {progress:1, travel:1});
  for (const offset of [-1, NaN, Infinity]) {
    assert.deepEqual(homeScrollProgress(offset, range, 3300), {progress:0, travel:0});
  }
});

test("native scroll visits the three web glyphs, expands between them, and returns exactly on reverse scroll", async () => {
  const m = await import("../src/features/home/lithoMotion.ts");
  const first = scene(m, 0), middle = scene(m, 1066), last = scene(m, 2132);
  assert.deepEqual([first.stage, first.morph, middle.stage, middle.morph, last.stage, last.morph], [0, 0, 1, 0, 1, 1]);
  for (const at of [533, 1599]) {
    const transition = scene(m, at);
    assert.ok(transition.wave > 0.9);
    assert.ok(transition.morph > 0.45 && transition.morph < 0.55);
  }
  for (const stop of [first, middle, last]) near(stop.wave, 0);
  assert.ok(scene(m, 1530).worldX < 0);
  assert.deepEqual(scene(m, 0), first);
  assert.equal(scene(m, 9900).morph, 1);
});

test("reduced motion freezes the readable first glyph even after scrolling", async () => {
  const m = await import("../src/features/home/lithoMotion.ts");
  const a = scene(m, 0, 0, true), b = scene(m, 2132, 10, true);
  for (const k of ["cameraZ", "worldX", "worldY", "stage", "morph", "wave", "yaw", "roll", "elapsed"]) assert.equal(a[k], b[k], k);
  near(b.cameraZ, 12);
  near(b.morph, 0);
});
