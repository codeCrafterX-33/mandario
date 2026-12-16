import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { buildXray, inspectXray, strokeGuide, type XraySelection } from "../lib/character-xray";

const data = (hanzi: string, folder = "strokes") =>
  JSON.parse(readFileSync("public/character-lab/" + folder + "/" + hanzi.codePointAt(0)!.toString(16) + ".json", "utf8"));

function learner(hanzi: string, mode = "watch", folder = "strokes") {
  const map = buildXray(mode, data(hanzi, folder));
  let cursor: XraySelection | null = null;
  const view = () => inspectXray(map, "idle", cursor);
  return {
    view,
    press(label: string) {
      const { controls, steps } = view();
      const control = [...controls, ...steps].find(c => c.label === label && !c.disabled);
      assert.ok(control, label);
      cursor = control.next;
    },
  };
}

test("X-ray uses the same padded, inverted grid as both writers and preserves turns", () => {
  const guide = strokeGuide([[0, 900], [1024, 900], [1024, -124]])!;
  assert.deepEqual(guide.start, { x: 21, y: 21 });
  assert.deepEqual(guide.end, { x: 259, y: 259 });
  assert.match(guide.path, /259 21/);
  assert.match(guide.direction, /top left.*bottom right/);
  assert.equal(strokeGuide([[20, 30], [20, 30]]), null);
  assert.equal(strokeGuide([[1, 1], [3, NaN]]), null);
  assert.match(strokeGuide(data("一").medians[0])!.direction, /left.*right/);
});

test("both Watch and Trace expose a closed guide, never recall, missing data or active playback", () => {
  for (const mode of ["write", "memory"]) assert.equal(buildXray(mode, data("好")), null);
  assert.equal(buildXray("watch", undefined), null);
  assert.equal(buildXray("trace", {strokes:["M0 0"], medians:[]}), null);
  for (const mode of ["watch", "trace"]) {
    const map = buildXray(mode,data("好"))!;
    const initial = inspectXray(map, "idle", null);
    assert.equal(initial.frame, null);
    assert.deepEqual(initial.controls.map(c => c.label), ["Stroke order X-ray"]);
    assert.equal(initial.controls[0].pressed, false);
    for (const busy of ["playing","paused","step"] as const) {
      const { frame, controls, steps } = inspectXray(map, busy, initial.controls[0].next);
      assert.equal(frame, null);
      assert.equal(controls[0].disabled, true);
      assert.equal(steps.length, 0);
    }
  }
});

test("国 and 國 get every original stroke number, with different verified outlines per form", () => {
  for (const [hanzi, count, folder] of [["国", 8, "strokes"], ["國", 11, "traditional"]] as const) {
    const ui = learner(hanzi, "watch", folder);
    ui.press("Stroke order X-ray");
    assert.deepEqual(ui.view().frame?.marks.map(mark => mark.number), Array.from({length: count}, (_, i) => i + 1));
    assert.deepEqual(ui.view().frame?.outlines, data(hanzi, folder).strokes);
    assert.ok(ui.view().frame?.marks.every(mark => mark.arrow.endsWith(" Z")));
    assert.match(ui.view().frame!.status, /Numbers mark where to start/);
  }
});

test("国: isolate 1, 2 and 8 in the overview and step through without renumbering", () => {
  const ui = learner("国");
  ui.press("Stroke order X-ray");
  assert.equal(ui.view().frame?.marks.length, 8);
  ui.press("Radical only");
  assert.deepEqual(ui.view().frame?.marks.map(m => m.number), [1,2,8]);
  ui.press("Step through strokes");
  assert.equal(ui.view().frame?.marks[0].number, 1);
  ui.press("Next");
  ui.press("Next");
  assert.match(ui.view().frame!.status, /Stroke 8 of 8/);
  assert.equal(ui.view().steps.find(c => c.label === "Next")?.disabled, true);
  ui.press("Radical only");
  assert.equal(ui.view().frame?.marks[0].number, 8);
  ui.press("Previous");
  assert.equal(ui.view().frame?.marks[0].number, 7);
  ui.press("Step through strokes");
  assert.equal(ui.view().frame?.marks.length, 8);
  ui.press("Stroke order X-ray");
  assert.equal(ui.view().frame, null);
});

test("a glyph or malformed mapping never fabricates a radical", () => {
  const source = data("好");
  for (const radStrokes of [undefined, [], [0,0], [2,-1], [0.5], [6], [0,1,2,3,4,5], "0,1,2"]) {
    const map = buildXray("watch", {...source, radStrokes})!;
    assert.equal(map.radical.length, 0);
    assert.ok(!inspectXray(map, "idle", {index:null, radicalOnly:true}).controls.some(c => c.label === "Radical only"));
  }
  assert.equal(buildXray("watch",data("行"))!.radical.length, 0);
  assert.deepEqual(buildXray("watch",source)!.radical, [0,1,2]);
});

test("one stroke has a verbal direction without unnecessary step or filter controls", () => {
  const ui = learner("一");
  ui.press("Stroke order X-ray");
  assert.match(ui.view().frame!.status, /Stroke 1 of 1.*left.*right/);
  assert.equal(ui.view().controls.length, 1);
  assert.equal(ui.view().steps.length, 0);
});

test("every local stroke asset has usable arrows and separates its numbers in the full diagram", () => {
  for (const path of ["strokes", "traditional"]) {
    const folder = "public/character-lab/" + path;
    for (const file of readdirSync(folder).filter(file => /^[0-9a-f]+\.json$/.test(file))) {
      const source = JSON.parse(readFileSync(folder + "/" + file, "utf8"));
      const map = buildXray("watch",source)!;
      assert.equal(map.guides.length, source.strokes.length, file);
      const { marks } = inspectXray(map, "idle", {index:null,radicalOnly:false}).frame!;
      for (const [i, guide] of marks.entries()) {
        assert.ok(guide.marker.x >= 9 && guide.marker.y >= 9 && guide.marker.x <= 271 && guide.marker.y <= 271, file);
        assert.ok(Math.hypot(guide.end.x - guide.marker.x, guide.end.y - guide.marker.y) >= 18, file + ": number must not cover its arrow");
        assert.doesNotMatch(guide.path + guide.arrow, /NaN|Infinity/);
        assert.ok(guide.direction.length);
        for (const earlier of marks.slice(0,i))
          assert.ok(Math.hypot(guide.marker.x - earlier.marker.x, guide.marker.y - earlier.marker.y) >= 19, file + ": numbers must not overlap");
      }
    }
  }
});
