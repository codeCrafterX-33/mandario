import assert from "node:assert/strict";
import { test } from "node:test";
import { bookSpread, pageAtOffset, pageOffsets } from "../lib/book-spread";

test("book turns visit every page once and retrace the same spreads", () => {
  for (const wide of [true, false]) {
    for (let count = 1; count <= 12; count++) {
      const seen: number[] = [];
      const starts: number[] = [];
      let spread = bookSpread(0, count, wide);
      while (true) {
        starts.push(spread.first);
        for (const index of [spread.left, spread.right]) {
          if (index === null) continue;
          seen.push(index);
          assert.deepEqual(bookSpread(index, count, wide), spread);
        }
        if (spread.next === count) break;
        spread = bookSpread(spread.next, count, wide);
      }
      assert.deepEqual(seen, Array.from({ length: count }, (_, i) => i));
      while (starts.length) {
        assert.equal(spread.first, starts.pop());
        if (!starts.length) break;
        spread = bookSpread(spread.previous, count, wide);
      }
      assert.equal(spread.previous, -1);
    }
  }
  assert.deepEqual(pageOffsets([20, 8, 17]), [0, 20, 28]);
});

test("reflow keeps the anchored text or revision block in view", () => {
  const anchor = pageOffsets([4, 4, 3, 2])[2];
  for (const lengths of [[2, 2, 2, 2, 2, 3], [6, 6, 1], [13]]) {
    const offsets = pageOffsets(lengths);
    const page = pageAtOffset(offsets, anchor);
    assert.ok(offsets[page] <= anchor && anchor < offsets[page] + lengths[page]);
    for (const wide of [true, false]) {
      const spread = bookSpread(page, offsets.length, wide);
      assert.ok(spread.left === page || spread.right === page);
    }
  }
});
