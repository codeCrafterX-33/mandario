import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import esmock from "esmock";
import { courseTracks } from "../lib/chinese-course";
import { bundledCourseCatalog } from "../lib/published-course-catalog";
import { drillHref, drillParams, drillWorksheetHref } from "../lib/character-drill";
import { lessonCharacterDrills } from "../lib/lesson-character-drills";
import { buildWorksheet, renderWorksheet, worksheetSize } from "../lib/character-worksheet";
import { worksheetPdf } from "../lib/character-worksheet-pdf";

const lesson = courseTracks["hsk-1"].lessons[0];
const drills = lessonCharacterDrills(lesson);
const params = drillParams(lesson.slug, drills.set!);
const word = {lesson:lesson.slug, drill:"v1.memory.word.你好"};

test("worksheet uses only the ordered, published drill, including word readings; no URL text or learner data", async () => {
  const result = await buildWorksheet({...params, ...{user:"private", next:"https://other.test"}}, lesson);
  assert.ok(result);
  assert.equal(result.returnPath, drillHref(params));
  assert.deepEqual(result.rows.map(p=>p.id), drills.set!.prompts.map(p=>p.id));
  for (const size of ["a4", "letter"] as const) {
    const image = renderWorksheet(result, size, "https://example.test");
    assert.equal((image.svg.match(/data-trace=/g) ?? []).length, result.rows.length * 2);
    assert.equal((image.svg.match(/data-step=/g) ?? []).length, result.rows.reduce((n,r)=>n+r.strokes.length,0));
    assert.ok((image.svg.match(/data-recall=/g) ?? []).length >= result.rows.length * 4);
    assert.doesNotMatch(image.svg, /other.test|private/);
    assert.match(image.svg, /Mandario/);
    assert.equal(image.url, "https://example.test" + drillHref(params));
  }
  const words = await buildWorksheet(word, lesson);
  assert.deepEqual(words?.rows.map(p=>p.pinyin), ["nǐ","hǎo"]);
  assert.equal(words?.returnPath,drillHref(word));
  assert.equal(await buildWorksheet({...word,drill:"v1.trace.word.龘"}, lesson), null);
  assert.equal(await buildWorksheet({...word,drill:"v1.trace.set.我好"}, lesson), null);
  assert.equal(await buildWorksheet({...word,lesson:"../etc"}, lesson), null);
  assert.equal(worksheetSize("letter"),"letter");
  assert.equal(worksheetSize(["letter","a4"]),"a4");
  assert.equal(worksheetSize("poster"),"a4");
});

test("both print sizes embed the official wordmark and produce a complete linked PDF", async () => {
  const logo = await readFile(resolve("public/images/mandario/mandario-logo.png"));
  const sheet = await buildWorksheet(word,lesson);
  assert.ok(sheet);
  for(const size of ["a4","letter"] as const){
    const output = renderWorksheet({...sheet,title:"<img> & friends"},size,"https://example.test");
    assert.match(output.svg,/&lt;img&gt; &amp; friends/);
    const embedded = output.svg.match(/xlink:href="data:image\/png;base64,([^"]+)" aria-label="Mandario wordmark"/)?.[1];
    assert.ok(embedded);
    assert.deepEqual(Buffer.from(embedded,"base64"),logo);
    const bytes = await worksheetPdf(output);
    const doc = bytes.toString("latin1");
    assert.ok(doc.startsWith("%PDF-1."));
    assert.ok(doc.includes(size==="letter"?"/MediaBox [0 0 612 792]":"/MediaBox [0 0 595.28 841.89]"));
    assert.match(doc,/\/Count 1\b/);
    assert.ok(doc.includes("/URI ("+output.url+")"));
    const xref = Number(/startxref\n(\d+)\n%%EOF/.exec(doc)?.[1]);
    assert.ok(doc.slice(xref).startsWith("xref"));
    for (const [,offset] of doc.slice(xref).matchAll(/(\d{10}) 00000 n/g)) {
      assert.match(doc.slice(Number(offset),Number(offset)+16),/^\d+ 0 obj/);
    }
  }
});

test("worksheet preview and PDF require sign-in before reading a lesson and refuse unknown or stale drills", async t=>{
  const old = Object.getOwnPropertyDescriptor(globalThis,"React");
  Object.assign(globalThis,{React});
  t.after(()=> { if(old) Object.defineProperty(globalThis,"React",old); else Reflect.deleteProperty(globalThis,"React"); });
  let userId: string | null = null, requests=0;
  const mock = {
    "@clerk/nextjs/server": {auth:async()=>({userId})},
    [resolve("lib/env-flags.ts")]:{isClerkConfigured:()=>true},
    [resolve("lib/published-course-reader.ts")]:{getPublishedLessonsBySlug:async()=>{requests++;return bundledCourseCatalog}},
  };
  const imageMock = {default: ({src,alt}: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement("img",{src,alt})};
  const page = await esmock.strict(resolve("app/learn/characters/worksheet/page.tsx"),{
    ...mock,
    "next/navigation":{redirect:(url:string)=>{throw Error(url)}},
    [resolve("components/character-lab/character-lab.css")]:{},
    [resolve("app/learn/characters/worksheet/worksheet.css")]:{},
  }, { "next/image":imageMock });
  const api = await esmock.strict(resolve("app/learn/characters/worksheet/pdf/route.ts"),mock);
  const open=async(query:object)=>renderToStaticMarkup(await page.default({searchParams:Promise.resolve(query)}));
  const request=(query:object)=>api.GET(new Request("https://example.test/learn/characters/worksheet/pdf?"+new URLSearchParams({...query})));
  await assert.rejects(open({...word,size:"letter",next:"https://other.test"}),{message:"/sign-in?redirect_url="+encodeURIComponent(drillWorksheetHref(word,"memory")+"&size=letter")});
  assert.equal((await request(word)).status,401);
  assert.equal(requests,0);
  userId="private-account";
  const view=await open({...word,size:"letter",alias:userId});
  assert.match(view,/US Letter/);
  assert.match(view,/Download PDF/);
  assert.match(view,/Back to drill/);
  assert.doesNotMatch(view,/private-account/);
  assert.ok(view.includes(drillHref(word).replace("&","&amp;")));
  const response = await request({...word,size:"letter"});
  assert.equal(response.status,200);
  assert.equal(response.headers.get("content-type"),"application/pdf");
  assert.match(response.headers.get("cache-control"),/no-store/);
  assert.match(response.headers.get("content-disposition"),/attachment;.*letter\.pdf/);
  assert.equal((await request({...word,drill:"v1.trace.set.好"})).status,404);
  assert.match(await open({lesson:word.lesson,drill:"invalid"}),/Worksheet unavailable/i);
  assert.match(await open({}),/Make a practice sheet|Preview worksheet/);
  const beforeCustom = requests;
  const custom = await open({characters:"国 國 國 你",size:"letter",pinyin:"1",art:"1"});
  assert.match(custom,/US Letter/);
  assert.match(custom,/国、國、國、你/);
  assert.match(custom,/Download PDF/);
  assert.match(custom,/pinyin=1&amp;art=1/);
  assert.doesNotMatch(await open({characters:"𰻞 你"}),/Download PDF/);
  assert.match(await open({characters:"𰻞 你"}),/No stroke model for 𰻞/);
  assert.equal((await request({characters:"𰻞你"})).status,422);
  assert.equal((await request({characters:"你好+"})).status,400);
  const customPdf = await request({characters:"国國國你我一二三十",size:"letter",art:"1"});
  assert.equal(customPdf.status,200);
  assert.match(customPdf.headers.get("content-disposition"),/attachment;.*handwriting-letter\.pdf/);
  assert.match(Buffer.from(await customPdf.arrayBuffer()).toString("latin1"),/\/Count 3\b/);
  assert.equal(requests,beforeCustom);
});
