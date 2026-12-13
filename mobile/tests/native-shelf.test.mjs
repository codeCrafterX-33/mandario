import assert from "node:assert/strict";
import test from "node:test";
import { advanceShelf, bookPose, faceMatrix, mod, selectShelfBook, shelfCoverBounds, shelfDistance, shelfReveal, shelfWindow } from "../src/features/learn/shelfMath.ts";
import { nativeReturnPath } from "../src/auth/nativeReturnPath.ts";

test("native shelf uses the web damping and wraps to the nearest copy", () => {
  assert.equal(advanceShelf(3, 4, 16, false, false), 4 - Math.exp(-5.2 * 0.016));
  assert.equal(advanceShelf(3, 4, 16, true, false), 4 - Math.exp(-18 * 0.016));
  assert.equal(selectShelfBook(29, 0, 30), 30);
  assert.equal(selectShelfBook(0, 25, 30), -5);
  assert.equal(shelfDistance(0, 29.5, 30), 0.5);
});

test("spine and cover project to perpendicular faces around one book axis", () => {
  const dimensions = { height: 240, spine: 40, depth: 145, gap: 8 };
  const left = bookPose(-0.5, dimensions);
  const right = bookPose(0.5, dimensions);
  assert.equal(left.x, -right.x);
  assert.equal(right.open, 0.5);
  const spine = faceMatrix(right, dimensions, false);
  const cover = faceMatrix(right, dimensions, true);
  assert.ok(Math.abs(spine[3] + cover[3]) < 1e-12);
  assert.ok(spine[12] < right.x && cover[12] > right.x);
});

test("the native ring wraps out of view and never clips a visible spine", () => {
  for (const [width, height] of [[402, 245.22], [844, 171.6], [1024, 307.2]]) {
    for (const notebook of [false, true]) {
      const dims = {
        height, spine: height * (notebook ? .112 : 142 / 840), gap: height * .032,
        depth: height * (notebook ? .64 : 474 / 900) * (width < 768 ? 1.15 : 1),
      };
      for (const count of [1, 2, 6, 12, 20, 40]) {
        const { radius, copies, mounted } = shelfWindow(count, width, dims);
        if (count === 1) { assert.equal(mounted, 1); continue; }
        assert.equal(copies % count, 0);
        assert.ok(copies / 2 > radius);
        if (width === 402 && count === 12 && !notebook) assert.equal(mounted, 12);
        for (const position of [-copies - 0.51, -.5, .25, copies - .49, copies * 4 + .8]) {
          const center = mod(Math.round(position), copies);
          const start = mounted === copies ? 0 : center - Math.floor(mounted / 2);
          const visible = new Set(Array.from({ length: mounted }, (_, i) => mod(start + i, copies)));
          for (let i = 0; i < copies; i++) {
            const r = shelfDistance(i, position, copies);
            if (Math.abs(r) <= radius) {
              assert.ok(visible.has(i));
            } else {
              const matrix = faceMatrix(bookPose(r, dims), dims, false);
              const nearestEdge = (Math.abs(matrix[12]) - dims.spine / 2) / matrix[15];
              assert.ok(nearestEdge > width / 2);
            }
          }
        }
      }
    }
  }
});

test("the preview tracks the projected active cover through a turn and wraparound", () => {
  const dims = { height: 240, spine: 40, depth: 145, gap: 8 };
  const stage = { pageX: 6, pageY: 190, width: 390, height: 324 };
  const settled = shelfCoverBounds(0, dims, stage);
  const project = 1 / (1 - (240 * .2 + 40 / 2) / 2200);
  const angle = 4.5 * Math.PI / 180;
  assert.ok(Math.abs((settled.left + settled.right) / 2 - 201) < 1e-8);
  assert.ok(Math.abs((settled.top + settled.bottom) / 2 - (352 - 6 * project)) < 1e-8);
  assert.ok(Math.abs(settled.right - settled.left - (145 * Math.cos(angle) + 240 * Math.sin(angle)) * project) < 1e-8);
  const left = shelfCoverBounds(.375, dims, stage);
  const right = shelfCoverBounds(-.375, dims, stage);
  assert.ok(left.left < settled.left && right.right > settled.right);
  assert.deepEqual(right, shelfCoverBounds(11.625, dims, stage));
});

test("preview uses a transform-only clip while keeping content at 1:1 scale", () => {
  const rect = { left: 72, top: 221, right: 232, bottom: 461 };
  const apply = (ops, x, y) => ops.reduceRight(([x, y], op) => {
    const angle = parseFloat(op.rotate ?? "0") * Math.PI / 180;
    return [
      (x * Math.cos(angle) - y * Math.sin(angle)) * (op.scaleX ?? 1) + (op.translateX ?? 0),
      (x * Math.sin(angle) + y * Math.cos(angle)) * (op.scaleY ?? 1) + (op.translateY ?? 0),
    ];
  }, [x, y]);
  for (const progress of [0, .33, .8, 1]) {
    const { frame, content } = shelfReveal(rect, 390, 844, progress);
    assert.deepEqual(Object.keys(frame).sort(), ["borderRadius", "transform"]);
    assert.deepEqual(Object.keys(content), ["transform"]);
    const left = apply(frame.transform, -195, 0), right = apply(frame.transform, 195, 0);
    assert.ok(Math.abs(Math.hypot(right[0] - left[0], right[1] - left[1]) - (160 + 230 * progress)) < 1e-8);
    const combined = [...frame.transform, ...content.transform];
    const origin = apply(combined, 152 - 195, 341 - 422);
    assert.ok(Math.abs(origin[0] + 43) < 1e-8 && Math.abs(origin[1] + 81) < 1e-8);
    const a = apply(combined, 0, 0), b = apply(combined, 30, 40);
    assert.ok(Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1]) - 50) < 1e-8);
  }
});

test("sign-in can resume a native exam but cannot follow an external or recursive destination", () => {
  assert.equal(nativeReturnPath("/exam/sample/attempt?attemptId=123"), "/exam/sample/attempt?attemptId=123");
  for (const target of ["https://example.com", "//example.com", "/%2fexample.com", "/sign-in", "/api/user", "/../other", "/foo\\bar"]) {
    assert.equal(nativeReturnPath(target), undefined);
  }
});
