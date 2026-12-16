import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { act } from "react";
import { characterLabCatalogue } from "../../lib/character-lab-corpus.ts";
import { matchStroke } from "../src/features/characters/strokeMatch.ts";
import { screen } from "./study-screen-host.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const glyph = characterLabCatalogue.find(c => c.hanzi === "人");
const dataFor = glyph => JSON.parse(read("../../public" + glyph.strokeDataUrl));

test("stroke scoring agrees with the web matcher on real strokes, reversed, short, repeated and detoured paths", () => {
  // The installed writer exposes no public pure matcher. Expose it only in this isolated test.
  const bundle = read("../../node_modules/hanzi-writer/dist/hanzi-writer.js");
  const oracle = runInNewContext(bundle.replace("  return HanziWriter;", "  return {strokeMatches,generateStrokes};") + "\nHanziWriter;", {global: {}, clearTimeout}, {timeout: 1000});
  let comparisons = 0;
  for (const glyph of characterLabCatalogue.filter(c => "人我一好学水中".includes(c.hanzi))) {
    const data = dataFor(glyph);
    const strokes = oracle.generateStrokes(data);
    for (const [index, median] of data.medians.entries()) {
      const start = median[0], end = median.at(-1);
      for (const drawn of [
        median, [start, ...median, end], [...median].reverse(), [start, start], [start, [start[0]+1, start[1]+1]],
        [start, [0,0], [1024,900], [1024,0], [0,900], end],
        median.map(([x,y]) => [x + 185, y + 15]), data.medians[index+1] ?? [start,end],
      ]) {
        for (const trace of [false, true]) {
          const user = { points: drawn.map(([x,y]) => ({x,y})) };
          const expected = oracle.strokeMatches(user, {strokes}, index, {isOutlineVisible: trace});
          assert.equal(matchStroke(drawn, median, { index, trace, medians: data.medians }), expected.isMatch,
            JSON.stringify({ hanzi: glyph.hanzi, index, drawn, trace }));
          comparisons++;
        }
      }
    }
  }
  assert.ok(comparisons >= 200);
});

const storage = (items = new Map()) => ({
  getAllKeys: async () => [...items.keys()],
  getItem: async k => items.get(k) ?? null,
  setItem: async (k,v) => {items.set(k, v);},
  removeItem: async k => {items.delete(k);},
});
const lab = async (t, store, id, submit, progress={}) => screen(t, "learn/characters", async (url, options) => {
  if (url === "/api/mobile/characters") return {catalogue: [glyph], levelOrder:{1:[glyph.id],2:[]}};
  if (url.startsWith("/api/learn/characters/progress?")) return {progress};
  if (url === glyph.strokeDataUrl) return dataFor(glyph);
  return submit(options.body);
}, {
  "react-native-safe-area-context": { useSafeAreaInsets: () => ({top:0,bottom:0}) },
  "@/auth/AuthProvider": {useMandarioAuth: () => ({userId:id, getToken:async()=>"test"})},
  "@react-native-async-storage/async-storage": store,
});

test("known characters open from memory; a repeated callback produces a single receipt", async t => {
  const posts = [];
  const progress = {[glyph.id]: {nextReviewAt:1}};
  const ui = await lab(t,storage(),"first", async body => {
    posts.push(body);
    return {acceptedOperationIds:[body.attempts[0].operationId],progress};
  },progress);
  await ui.press(/Due for review 人/);
  const [canvas] = ui.all("canvas");
  assert.equal(canvas.mode, "write");
  await act(async () => {canvas.onComplete(false);canvas.onComplete(false);});
  assert.equal(posts.length,1);
  assert.equal(posts[0].attempts[0].outcome,"unaided");
});

test("a lost writing receipt is replayed across remount with the same ID only for its own account", async t => {
  const disk = new Map();
  const store = storage(disk);
  const posts = [];
  const submit = body => {
    posts.push(body);
    if(posts.length === 1) throw Error("offline");
    return {acceptedOperationIds:[body.attempts[0].operationId],progress:{[glyph.id]:{nextReviewAt:1}}};
  };
  const first = await lab(t,store,"first",submit);
  await first.press(/Practise 人/);
  await first.press(/^From memory$/);
  const [canvas] = first.all("canvas");
  await act(async () => {canvas.onComplete(true);canvas.onComplete(true);});
  assert.equal(posts.length,1);
  assert.equal(disk.size,1);
  const saved = JSON.parse([...disk.values()][0]);
  assert.deepEqual(saved,posts[0]);
  assert.deepEqual(Object.keys(saved.attempts[0]).sort(),["characterId","operationId","outcome","practisedAt"]);
  await lab(t,store,"second",submit);
  assert.equal(posts.length,1);
  assert.equal(disk.size,1);
  const reopened = await lab(t,store,"first",submit);
  assert.deepEqual(posts,[saved,saved]);
  assert.equal(disk.size,0);
  await reopened.press(/Due for review 人/);
  assert.equal(reopened.all("canvas")[0].mode,"write");
});
