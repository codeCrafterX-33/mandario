import assert from "node:assert/strict";
import test from "node:test";
import { resolve } from "node:path";
import esmock from "esmock";
import sharp from "sharp";
import { drillParams } from "../lib/character-drill";
import { lessonCharacterDrills } from "../lib/lesson-character-drills";
import { courseTracks } from "../lib/chinese-course";
import { parseWorksheetRequest, worksheetApiHref } from "../lib/worksheet-request";

test("worksheet request parity: exact forms, ordered repetitions, and contextual default Pinyin", () => {
  const custom = parseWorksheetRequest(new URLSearchParams("characters=學学學&size=letter&pinyin=1&art=1&page=2"));
  assert.deepEqual(custom && custom.source, {kind:"custom",characters:["學","学","學"]});
  assert.equal(custom && custom.size,"letter");
  assert.equal(custom && custom.page,2);
  assert.equal(custom && custom.pinyin,true);
  assert.equal(custom && custom.art,true);
  const q=new URLSearchParams("lesson=hsk1-first-connections&drill=v1.trace.set.人你好我");
  assert.equal(parseWorksheetRequest(q)?.pinyin,true);
  q.set("pinyin","0");
  assert.equal(parseWorksheetRequest(q)?.pinyin,false);
  q.append("characters","國");
  assert.equal(parseWorksheetRequest(q),null);
  assert.equal(parseWorksheetRequest(new URLSearchParams("characters=人&characters=你")),null);
  assert.equal(parseWorksheetRequest(new URLSearchParams("characters="+"人".repeat(13))),null);
  assert.equal(parseWorksheetRequest(new URLSearchParams("lesson=../../private&drill=v1.trace.set.人")),null);
  assert.match(worksheetApiHref("preview", {source:{kind:"custom",characters:["學","学","學"]}, size:"letter",
    pinyin:true, art:true, day:"2026-12-16",page:2}),/^\/api\/mobile\/characters\/worksheet\/preview\?characters=/);
});

test("native worksheet routes reject signed-out requests; authenticated preview, search and PDF match Mandario", async () => {
  const lesson=courseTracks["hsk-1"].lessons[0];
  assert.ok(lesson);
  const practice=lessonCharacterDrills(lesson).set;
  assert.ok(practice);
  const assignment=new URLSearchParams(drillParams(lesson.slug,practice));
  let authorized=false;
  let reads=0;
  const stubs={
    "@clerk/nextjs/server":{auth:async()=>({userId:authorized ? "synthetic-learner":null})},
    [resolve("lib/env-flags.ts")]:{isClerkConfigured:()=>true},
    [resolve("lib/published-course-reader.ts")]:{getPublishedLessonsBySlug:async ([slug]:string[])=>{
      reads++;
      return {findLesson: (key:string)=>slug===key && key===lesson.slug ? lesson : undefined};
    }},
  };
  async function route(tail:string,native=true) {
    return await esmock.strict(resolve(native ? "app/api/mobile/characters/worksheet/"+tail+"/route.ts" : "app/learn/characters/worksheet/pdf/route.ts"),stubs,stubs);
  }
  const [preview,search,pdf,web]=await Promise.all([route("preview"),route("search"),route("pdf"),route("pdf",false)]);
  const req=(kind:string,q:URLSearchParams|string="")=>new Request("https://mandario.test/api/mobile/characters/worksheet/"+kind+"?"+q);
  try {
    assert.equal((await preview.GET(req("preview",assignment))).status,401);
    assert.equal((await search.GET(req("search","q=ni"))).status,401);
    assert.equal((await pdf.GET(req("pdf",assignment))).status,401);
    assert.equal(reads,0);
    authorized=true;
    const matches=await search.GET(req("search","q=ni"));
    assert.equal(matches.status,200);
    assert.equal((await matches.json())[0].hanzi,"你");
    const options="characters=学學学你国國&size=letter&pinyin=1&art=1&page=2";
    const res=await preview.GET(req("preview",options));
    assert.equal(res.status,200);
    assert.equal(res.headers.get("cache-control"),"private, no-store");
    const rendered=await res.json();
    assert.equal(rendered.status,"ready");
    assert.equal(rendered.pages,2);
    assert.equal(rendered.page,2);
    assert.deepEqual(rendered.rows.map((x:{hanzi:string})=>x.hanzi),["你","国","國"]);
    assert.match(rendered.image,/^data:image\/png;base64,/);
    const md=await sharp(Buffer.from(rendered.image.split(",")[1],"base64")).metadata();
    assert.equal(md.format,"png");
    assert.equal(Math.round(md.width!/md.height!*100),77);
    const response=await pdf.GET(req("pdf",options));
    const download=Buffer.from(await response.arrayBuffer());
    const fromWeb=Buffer.from(await (await web.GET(req("pdf",options))).arrayBuffer());
    assert.equal(response.headers.get("Content-Type"),"application/pdf");
    assert.match(response.headers.get("Content-Disposition") ?? "",/mandario-handwriting-letter\.pdf/);
    assert.ok(download.subarray(0,8).toString("ascii")==="%PDF-1.4");
    assert.match(download.toString("latin1"),/\/Count 2/);
    assert.deepEqual(download,fromWeb);
    const lessonResult=await (await preview.GET(req("preview",assignment))).json();
    assert.equal(lessonResult.status,"ready");
    assert.equal(lessonResult.source,"lesson");
    assert.equal(lessonResult.title,lesson.title);
    assert.deepEqual(lessonResult.rows.map((x:{pinyin:string})=>x.pinyin),practice.prompts.map(x=>x.pinyin));
    assignment.set("pinyin","0");
    assert.ok((await (await preview.GET(req("preview",assignment))).json()).rows.every((row:{pinyin:string})=>!row.pinyin));
    assignment.set("drill","v1.trace.set.龘");
    assert.equal((await preview.GET(req("preview",assignment))).status,404);
    const unsupported=await preview.GET(req("preview","characters=龘"));
    assert.equal(unsupported.status,422);
    assert.deepEqual(await unsupported.json(),{status:"unsupported",characters:["龘"],error:"No stroke model for 龘. Edit the characters to continue."});
  } finally {
    for (const handler of [preview,search,pdf,web]) esmock.purge(handler);
  }
});
