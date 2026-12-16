import { test } from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import esmock from "esmock";
import { characterLabCatalogue } from "../lib/character-lab-corpus";

test("the Character Lab guide has real examples and keyboard-operated help with routes to the tools", async (t) => {
  const old = Object.getOwnPropertyDescriptor(globalThis, "React");
  Object.assign(globalThis, { React });
  t.after(() => { if (old) Object.defineProperty(globalThis, "React", old); else Reflect.deleteProperty(globalThis, "React"); });
  let userId: string | null = null;
  const page = await esmock.strict(resolve("app/learn/characters/guide/page.tsx"), {
    "@clerk/nextjs/server": { auth: async () => ({ userId }) },
    "next/navigation": { redirect: (path: string) => { throw Error(path); } },
    [resolve("lib/env-flags.ts")]: { isClerkConfigured: () => true },
    [resolve("components/character-lab/character-lab.css")]: {},
    [resolve("app/learn/characters/guide/guide.css")]: {},
  }, { "next/image": { default: ({ src, alt }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement("img", { src, alt }) } });
  await assert.rejects(page.default(), { message: "/sign-in?redirect_url=%2Flearn%2Fcharacters%2Fguide" });
  userId = "learner";
  const html = renderToStaticMarkup(await page.default());
  assert.match(html, /<h1[^>]*>How to use Character Lab<\/h1>/);
  assert.equal((html.match(/<details(?=[ >])/g) ?? []).length, 5);
  assert.equal((html.match(/<summary(?=[ >])/g) ?? []).length, 5);
  for (const title of ["Stroke order", "Radicals", "Pinyin and tones", "Worksheets", "Sharing with a tutor"]) {
    assert.match(html, new RegExp("<h2[^>]*><span><span>" + title + "</span>"));
  }
  for (const route of [
    '/learn/characters',
    '/learn/characters?level=1#character-lab-browse-title',
    '/learn/characters?level=3#character-lab-browse-title',
    '/learn/characters/tones',
    '/learn/characters/worksheet',
    '/learn',
  ]) assert.ok(html.includes('href="' + route + '"'), route);
  assert.ok(characterLabCatalogue.some(c => c.hanzi === "三" && c.levels.includes(1) && c.strokeCount === 3));
  assert.ok(characterLabCatalogue.some(c => c.hanzi === "河" && c.levels.includes(3) && c.radical === "水"));
  assert.equal((html.match(/laoshi-tip\.webp/g) ?? []).length, 2, "one image and its preload");
  assert.match(html, /Stroke order X-ray/);
  assert.match(html, /氵/);
  assert.match(html, /Print handwriting worksheet/);
  assert.match(html, /sign in to practise/);
  assert.doesNotMatch(html, /learner&|mandario:\/\/|Cantonese|Jyutping/);
});
