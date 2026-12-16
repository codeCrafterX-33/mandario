import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "node:path";
import esmock from "esmock";
import { readWorksheetPreview } from "../lib/worksheet-preview";
import { worksheetPreviewHref } from "../lib/worksheet-input";

test("in-place worksheet preview matches PDF settings and pages without creating a PDF", async () => {
  const request={characters:[..."学學你好我一二三"],pinyin:true,art:true,size:"letter" as const,page:2};
  assert.match(worksheetPreviewHref(request),/worksheet\/preview\?.*size=letter&pinyin=1&art=1&page=2$/);
  const output=await readWorksheetPreview(request);
  assert.equal(output.status,"ready");
  if(output.status!=="ready") throw Error("expected preview");
  assert.equal(output.page,2);
  assert.equal(output.pages,2);
  assert.equal(output.width,612);
  assert.equal(output.height,792);
  assert.deepEqual(output.rows.map(row=>row.hanzi),[..."我一二三"]);
  assert.match(output.image,/^data:image\/svg\+xml;base64,/);
  const svg=Buffer.from(output.image.split(",")[1],"base64").toString("utf8");
  assert.match(svg,/Mandario wordmark/);
  assert.match(svg,/data:image\/jpeg;base64/);
  assert.doesNotMatch(svg,/%PDF-/);
  assert.deepEqual(await readWorksheetPreview({...request,characters:["𰻞","你"]}),{status:"unsupported",characters:["𰻞"]});
});

test("auto-preview uses existing sign-in and rejects invalid input before rendering",async()=>{
  let userId: string | null=null;
  const api=await esmock.strict(resolve("app/learn/characters/worksheet/preview/route.ts"),{
    "@clerk/nextjs/server":{auth:async()=>({userId})},
    [resolve("lib/env-flags.ts")]:{isClerkConfigured:()=>true},
  });
  const get=(params:Record<string,string>)=>api.GET(new Request("https://example.test/learn/characters/worksheet/preview?"+new URLSearchParams(params)));
  assert.equal((await get({characters:"你"})).status,401);
  userId="SYNTHETIC_LOCAL_USER";
  assert.equal((await get({characters:"XYZ"})).status,400);
  const valid=await get({characters:"你國國",size:"letter",pinyin:"1"});
  assert.equal(valid.status,200);
  assert.match(valid.headers.get("cache-control"),/no-store/);
  const contents=await valid.json();
  assert.equal(contents.status,"ready");
  assert.deepEqual(contents.rows.map((row:{hanzi:string})=>row.hanzi),["你","國","國"]);
  assert.doesNotMatch(JSON.stringify(contents),/SYNTHETIC_LOCAL_USER/);
});

test("generated dates are current calendar days, with invalid or unrelated values falling back to UTC", async () => {
  const {worksheetGenerationDay}=await import("../lib/worksheet-input");
  const now=new Date("2026-12-16T00:04:00.000Z");
  assert.equal(worksheetGenerationDay("2026-12-15",now),"2026-12-15"); // west of UTC
  assert.equal(worksheetGenerationDay("2026-12-17",new Date("2026-12-16T23:59:00.000Z")),"2026-12-17");
  assert.equal(worksheetGenerationDay("2026-12-18",now),"2026-12-16");
  assert.equal(worksheetGenerationDay("2026-02-31",now),"2026-12-16");
  assert.equal(worksheetGenerationDay("../2026-12-16",now),"2026-12-16");
  const response=await readWorksheetPreview({characters:["你"],size:"letter",pinyin:true,art:false,page:1});
  if(response.status!=="ready") throw Error("Expected current worksheet preview");
  const svg=Buffer.from(response.image.split(",")[1],"base64").toString("utf8");
  assert.match(svg,/>\d{1,2} [A-Z][a-z]{2} \d{4}<\/text>/);
  assert.doesNotMatch(svg,/Generated /);
  assert.match(svg,/>Date<\/text>/);
});
