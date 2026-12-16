import { strict as assert } from "node:assert";
import { test } from "node:test";
import { resolve } from "node:path";
import esmock from "esmock";
import { appendWorksheetCharacters } from "../lib/worksheet-input";
import { searchWorksheetCharacters } from "../lib/worksheet-character-search";

test("worksheet search ranks Hanzi, pinyin, and English, and returns checked exact forms", async () => {
  assert.equal((await searchWorksheetCharacters("你"))[0]?.hanzi, "你");
  assert.equal((await searchWorksheetCharacters("nǐ"))[0]?.hanzi, "你");
  assert.equal((await searchWorksheetCharacters("ni"))[0]?.hanzi, "你");
  assert.equal((await searchWorksheetCharacters("dog"))[0]?.hanzi, "狗");
  const scripts = await searchWorksheetCharacters("guo");
  assert.ok(scripts.some(x=>x.hanzi==="国" && !x.traditional));
  assert.ok(scripts.some(x=>x.hanzi==="國" && x.traditional));
  const [traditional] = await searchWorksheetCharacters("學");
  assert.equal(traditional?.hanzi,"學");
  assert.equal(traditional?.pinyin,"xué");
  assert.equal(traditional?.strokeCount,16);
  assert.ok((await searchWorksheetCharacters("shi")).length <= 6);
  assert.deepEqual(await searchWorksheetCharacters(" "),[]);
  assert.deepEqual(await searchWorksheetCharacters("a".repeat(49)),[]);
  assert.deepEqual(await searchWorksheetCharacters("𰻞"),[]);
});

test("adding a found glyph leaves typed input intact, with repeats, and honours the 12-character cap", () => {
  assert.equal(appendWorksheetCharacters("你\n國 國 ", "國"), "你\n國 國 國");
  assert.equal(appendWorksheetCharacters(" ", "一二三"), " 一二三");
  assert.equal(appendWorksheetCharacters("你".repeat(11), "你"), "你".repeat(12));
  assert.equal(appendWorksheetCharacters("你".repeat(12), "好"), null);
  assert.equal(appendWorksheetCharacters("國".repeat(10), "你我一"), null);
  assert.equal(appendWorksheetCharacters("abc", "国"), null);
  assert.equal(appendWorksheetCharacters("好", "/foreign"), null);
});

test("worksheet search follows worksheet access and never returns a full vocabulary export", async () => {
  let userId: string | null = null;
  const route=await esmock.strict(resolve("app/learn/characters/worksheet/search/route.ts"),{
    "@clerk/nextjs/server":{auth:async()=>({userId})},
    [resolve("lib/env-flags.ts")]:{isClerkConfigured:()=>true},
  });
  const request=(q:string)=>route.GET(new Request("https://example.test/learn/characters/worksheet/search?"+q));
  assert.equal((await request("q=ni")).status,401);
  userId="SYNTHETIC_WORKSHEET_TEST";
  const response=await request("q=dog");
  assert.equal(response.status,200);
  assert.match(response.headers.get("cache-control"),/private, no-store/);
  const body=await response.json();
  assert.equal(body[0].hanzi,"狗");
  assert.doesNotMatch(JSON.stringify(body),/SYNTHETIC_WORKSHEET_TEST|lessonSlug|audio|medians/);
  assert.equal((await request("q=狗&q=猫")).status,400);
  assert.equal((await request("q="+ "a".repeat(49))).status,400);
});
