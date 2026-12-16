import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { act } from "react";
import { characterLabCatalogue } from "../../lib/character-lab-corpus.ts";
import { drillParams } from "../../lib/character-drill.ts";
import * as xray from "../../lib/character-xray.ts";
import * as match from "../src/features/characters/strokeMatch.ts";
import { screen } from "./study-screen-host.mjs";

const loadStrokeData = url => JSON.parse(readFileSync(new URL("../../public" + url, import.meta.url)));
const lesson = JSON.parse(readFileSync(new URL("../../content/course/hsk-1/lessons/lesson-01.json", import.meta.url),"utf8"));
const set = {activity:lesson.steps.find(s=>s.kind==="characters").id, prompts:lesson.characters.map(({hanzi:id,pinyin,meaning})=>({id,pinyin,meaning}))};

async function launch(t, catalogue, params) {
  const writes = [], attempts = [];
  const svg = new Proxy({ __esModule: true }, {
    get: (target, name) => target[name] ?? (({children}) => name === "Text" ? null : children ?? null),
  });
  const ui = await screen(t, "learn/characters", async (url, options) => {
    if (url === "/api/mobile/characters") return {catalogue, levelOrder:{1:catalogue.map(entry=>entry.id),2:[]}};
    if (url.startsWith("/api/learn/characters/progress?")) return {progress:{}};
    if (url === "/api/mobile/courses/" + lesson.slug) return {lesson, characterDrills:{set,words:{}}};
    if (url.startsWith("/character-lab/strokes/")) return loadStrokeData(url);
    if (url === "/api/learn/characters/progress") {
      writes.push(options.body);
      return {acceptedOperationIds:[options.body.attempts[0].operationId]};
    }
    assert.fail(url);
  }, {
    "react-native": {PanResponder:{create: panHandlers => ({panHandlers})}},
    "react-native-svg": svg,
    "react-native-reanimated": {__esModule:true, default:{createAnimatedComponent:view=>view}},
    "expo-crypto": { randomUUID: () => "test-attempt" },
    "expo-router": {useLocalSearchParams:()=>params ?? {}},
    "@react-native-async-storage/async-storage": {
      getAllKeys:async()=>[], getItem:async()=>null, setItem:async()=>{}, removeItem:async()=>{},
    },
    "../../../../lib/character-xray": xray,
    "./strokeMatch": {...match, gradeStroke(drawn, median, options) {
      attempts.push(options.index);
      return match.gradeStroke(drawn, median, options);
    }},
  }, {
    "./StrokeXrayLayer": "../src/features/characters/StrokeXrayLayer.tsx",
    "@/features/characters/StrokeCanvas": "../src/features/characters/StrokeCanvas.tsx",
  });
  const grid = name => ui.all("view").find(v => v.accessibilityLabel === name);
  return {...ui,writes,attempts,grid};
}

async function draw(ui, median) {
  const grid = ui.grid("Character writing grid");
  assert.equal(grid.onStartShouldSetPanResponder(), true);
  const events = median.map(([x,y]) => ({nativeEvent:{locationX:21+x*238/1024,locationY:21+(900-y)*238/1024}}));
  await act(async () => {
    grid.onLayout({nativeEvent:{layout:{width:280}}});
    grid.onPanResponderGrant(events[0]);
    for (const event of events.slice(1,-1)) grid.onPanResponderMove(event);
    grid.onPanResponderRelease(events.at(-1));
  });
}

test("Watch and Trace show full stroke order, isolate verified radical, and keep traced ink when closed", async t => {
  const entry = characterLabCatalogue.find(c => c.hanzi === "国");
  const ui = await launch(t,[entry]);
  await ui.press(/Practise 国/);
  await ui.press(/^Watch$/);
  await ui.press(/^Stroke order X-ray$/);
  assert.match(ui.text(), /8 strokes\. Numbers mark where to start/);
  assert.equal(ui.button(/^Stroke order X-ray$/).accessibilityState.expanded, true);
  assert.ok(!ui.button(/Play strokes/));
  await ui.press(/^Radical only$/);
  assert.match(ui.text(), /Radical only\. 3 strokes/);
  await ui.press(/^Step through strokes$/);
  await ui.press(/^Next$/);
  await ui.press(/^Next$/);
  assert.match(ui.text(), /Radical only\. Stroke 8 of 8/);
  await ui.press(/^Stroke order X-ray$/);
  assert.ok(ui.button(/Play strokes/));

  await ui.press(/^Trace$/);
  const {medians} = loadStrokeData(entry.strokeDataUrl);
  await draw(ui, medians[0]);
  assert.match(ui.text(), /Stroke 2 of 8\. Follow the outline/);
  await ui.press(/^Stroke order X-ray$/);
  assert.ok(!ui.grid("Stroke order guide").onPanResponderRelease);
  assert.ok(!ui.button(/Clear grid|Hint: show next stroke/));
  await ui.press(/^Stroke order X-ray$/);
  assert.match(ui.text(), /Stroke 2 of 8\. Follow the outline/);
  await draw(ui, medians[1]);
  assert.match(ui.text(), /Stroke 3 of 8\. Follow the outline/);
  assert.deepEqual(ui.attempts, [0,1]);

  await ui.press(/^From memory$/);
  assert.ok(!ui.button(/Stroke order X-ray|Radical only/));
  assert.equal(ui.writes.length, 0);
});

test("lesson drill starts with X-ray in Trace and switches to a fresh guide for the next actual glyph", async t => {
  const catalogue = set.prompts.map(prompt => characterLabCatalogue.find(c => c.hanzi === prompt.id));
  const ui = await launch(t, catalogue, drillParams(lesson.slug, set));
  assert.match(ui.text(), /1 of 4/);
  await ui.press(/^Stroke order X-ray$/);
  const first = catalogue[0];
  assert.match(ui.text(), new RegExp(first.strokeCount + " strokes\\. Numbers mark where to start"));
  await ui.press(/^Try from memory$/);
  assert.ok(!ui.button(/Stroke order X-ray/));
  const {medians} = loadStrokeData(first.strokeDataUrl);
  for (const stroke of medians) await draw(ui, stroke);
  assert.equal(ui.writes[0].attempts[0].characterId, first.hanzi);
  assert.equal(ui.writes[0].attempts[0].outcome, "unaided");
  await ui.press(/^Next character$/);
  assert.match(ui.text(), /2 of 4/);
  assert.equal(ui.button(/^Stroke order X-ray$/).accessibilityState.expanded, false);
  await ui.press(/^Stroke order X-ray$/);
  assert.match(ui.text(), new RegExp(catalogue[1].strokeCount + " strokes\\. Numbers mark where to start"));
  assert.equal(ui.writes.length, 1);
});
