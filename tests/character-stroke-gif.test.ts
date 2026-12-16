import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "node:path";
import esmock from "esmock";
import sharp from "sharp";
import { parseGifRequest, renderStrokeGif } from "../lib/character-stroke-gif";

test("GIFs accept exact Han forms in order, not files, oversized sets, or conflicting options", () => {
  const parse = (raw: string) => parseGifRequest(new URLSearchParams(raw));
  assert.deepEqual(parse("characters=国國國%20你"), {characters: [..."国國國你"], speed: 1, grid: true});
  assert.deepEqual(parse("characters=一&speed=0.5&grid=0"), {characters:["一"], speed:0.5, grid:false});
  for (const query of ["", "characters=../../bad", "characters=一a", "characters=一二三四五六七", "characters=一&characters=二",
    "characters=一&speed=0", "characters=一&speed=NaN", "characters=一&speed=1&speed=1", "characters=一&grid=on"]) {
    assert.equal(parse(query), null);
  }
});

async function decoded(input: string, speed = 1, grid = false) {
  const bytes = await renderStrokeGif({characters: [...input], speed, grid});
  assert.ok(bytes);
  assert.equal(bytes.subarray(0,6).toString(), "GIF89a");
  const image = sharp(bytes, {animated:true});
  const {pages, pageHeight, width, delay, loop} = await image.metadata();
  assert.ok(width && pageHeight && pages && delay);
  assert.equal(pageHeight,width);
  assert.equal(loop,0);
  assert.equal(delay.length, pages);
  const raw = await image.removeAlpha().raw().toBuffer();
  const frames = Array.from({length:pages}, (_,i) => raw.subarray(i * width * width * 3, (i+1) * width * width * 3));
  return {frames, delay, width, bytes};
}

// Count inked pixels in a region, ignoring grid lines and unpainted guide strokes.
function painted(frame: Buffer, width: number, part: "left" | "right" | "all" = "all") {
  let count = 0;
  for (let i=0; i<frame.length; i+=3) {
    const x = (i/3) % width;
    if (part==="left" && x>width*.4 || part==="right" && x<width*.6) continue;
    if (frame[i+1]<125) count++;
  }
  return count;
}

test("the downloaded GIF paints 人 left then right; even one stroke animates, and speed and grid affect the file", async () => {
  const {frames, width, delay} = await decoded("人");
  assert.ok(frames.length>=6);
  assert.equal(painted(frames[0],width),0);
  const midway = frames[Math.floor((frames.length-1)/2)];
  assert.ok(painted(midway,width,"left")>20);
  assert.equal(painted(midway,width,"right"),0);
  assert.ok(painted(frames.at(-1)!,width,"right")>20);
  assert.ok(painted(frames[1],width) < painted(midway,width));
  const slow = await decoded("人", .5, true);
  assert.ok(slow.delay[1]>delay[1]);
  assert.notDeepEqual(slow.frames[0], frames[0]);
  const one = await decoded("一");
  assert.ok(one.frames.length >= 3);
  assert.ok(painted(one.frames[1],one.width,"left")>0);
  assert.equal(painted(one.frames[1],one.width,"right"),0);
  assert.ok(painted(one.frames.at(-1)!,one.width,"right")>0);
});

test("simplified, traditional and repeated characters are separate in the same animation", async () => {
  const {frames,width} = await decoded("国國国");
  const ink = frames.map(f => painted(f,width));
  const finals = ink.filter((_, index) => index===frames.length-1 || ink[index+1]===0);
  assert.equal(finals.length,3);
  assert.ok(Math.abs(finals[0]-finals[2])<100);
  assert.ok(Math.abs(finals[0]-finals[1])>100);
  assert.equal(await renderStrokeGif({characters:["一","𰻞"],speed:1,grid:true}),null);
});

test("anonymous requests do not build GIFs; authorized output is a private download", async () => {
  let userId: string | null=null;
  const api = await esmock.strict(resolve("app/learn/characters/worksheet/gif/route.ts"),{
    "@clerk/nextjs/server": {auth:async()=>({userId})},
    [resolve("lib/env-flags.ts")]:{isClerkConfigured:()=>true},
  });
  const get=(qs:string)=>api.GET(new Request("https://example.test/learn/characters/worksheet/gif?"+qs));
  assert.equal((await get("characters=一")).status,401);
  userId="signed-in";
  assert.equal((await get("characters=一&speed=30")).status,400);
  assert.equal((await get("characters=𰻞")).status,404);
  const result=await get("characters=一");
  assert.equal(result.status,200);
  assert.match(result.headers.get("content-type"),/^image\/gif/);
  assert.match(result.headers.get("content-disposition"),/attachment;.*\.gif/);
  assert.match(result.headers.get("cache-control"),/private.*no-store/);
  assert.equal(Buffer.from(await result.arrayBuffer()).subarray(0,6).toString(),"GIF89a");
});

test("iOS GIF endpoint requires sign-in, validates each batch, and serves the same animation as the browser", async () => {
  let userId: string | null=null;
  const stubs={
    "@clerk/nextjs/server": {auth:async()=>({userId})},
    [resolve("lib/env-flags.ts")]:{isClerkConfigured:()=>true},
  };
  const api=await esmock.strict(resolve("app/api/mobile/characters/worksheet/gif/route.ts"), stubs, stubs);
  const get=(q:string)=>api.GET(new Request("https://mandario.test/api/mobile/characters/worksheet/gif?"+q));
  try {
    assert.equal((await get("characters=一")).status,401);
    userId="learner";
    assert.equal((await get("characters=一二三四五六七")).status,400);
    assert.equal((await get("characters=你&speed=1&speed=2")).status,400);
    assert.equal((await get("characters=龘")).status,404);
    const response=await get("characters=學学學&speed=1.75&grid=0");
    assert.equal(response.status,200);
    assert.equal(response.headers.get("content-type"),"image/gif");
    assert.equal(response.headers.get("cache-control"),"private, no-store");
    const file=Buffer.from(await response.arrayBuffer());
    const web=await renderStrokeGif({characters:[..."學学學"],speed:1.75,grid:false});
    assert.ok(web && web.equals(file));
    const metadata=await sharp(file,{animated:true}).metadata();
    assert.equal(metadata.loop,0);
    assert.ok(metadata.pages && metadata.pages>3);
  } finally { esmock.purge(api); }
});
