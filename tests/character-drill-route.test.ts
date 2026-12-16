import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import React from "react";
import esmock from "esmock";
import { renderToStaticMarkup } from "react-dom/server";
import { courseTracks } from "../lib/chinese-course";
import { drillHref, drillParams } from "../lib/character-drill";

test("lesson → drill → sign-in → same ordered tracing grid or memory prompt, with a safe route back", async t => {
  const old = Object.getOwnPropertyDescriptor(globalThis, "React");
  Object.assign(globalThis, {React});
  t.after(() => { if (old) Object.defineProperty(globalThis, "React", old); else Reflect.deleteProperty(globalThis, "React"); });
  let userId: string | null = "private-account";
  const shared = {
    "@clerk/nextjs/server": {auth:async () => ({userId})},
    [path.resolve("lib/env-flags.ts")]: { isClerkConfigured: () => true, isDatabaseConfigured: () => false },
  };
  const lessonPage = await esmock.strict(path.resolve("app/learn/[slug]/page.tsx"), {
    ...shared,
    [path.resolve("components/learn/LessonStudio.tsx")]: {LessonStudio:()=>null},
    [path.resolve("components/learn/learn.css")]: {},
  });
  const lesson = courseTracks["hsk-1"].lessons[0];
  const tree = await lessonPage.default({params: Promise.resolve({slug: lesson.slug})});
  const drills = tree.props.children.props.characterDrills;
  assert.ok(drills?.set);
  const api = await esmock.strict(path.resolve("app/api/mobile/courses/[slug]/route.ts"), {
    [path.resolve("lib/mobile-api.ts")]: {
      requireMobileUserId: async()=>userId, mobileJson: (value: unknown)=>Response.json(value),
      mobileErrorResponse: (error: unknown)=>{throw error;},
    },
    [path.resolve("lib/prismadb.ts")]: { prismadb: {
      courseLessonProgress: { findUnique: async()=>({completedSteps:[]}) },
      savedCourseWord: { findMany: async()=>[] },
    }},
    [path.resolve("lib/published-unit-checkpoint.ts")]: {publishedUnitCheckpoint:async()=>null},
    [path.resolve("lib/published-course-reader.ts")]: {getPublishedLessonAndNext: async()=>({lesson, isPublished:false})},
  });
  const response=await api.GET(null, {params:Promise.resolve({slug:lesson.slug})});
  assert.deepEqual((await response.json()).characterDrills, drills);
  const params = drillParams(lesson.slug, drills.set);
  const experience = await esmock.strict(path.resolve("components/character-lab/CharacterLabExperience.tsx"), {
    [path.resolve("components/ui/SelectField.tsx")]: {SelectField:()=>null},
    [path.resolve("components/character-lab/CharacterPracticePad.tsx")]: { CharacterPracticePad: ({character,mode}: {character:{hanzi:string},mode:string}) =>
      React.createElement("div", {"data-mode":mode,"data-char":character.hanzi}) },
  });
  const lab = await esmock.strict(path.resolve("app/learn/characters/page.tsx"), {
    ...shared,
    "next/navigation": {redirect: (url:string) => { throw Error(url); }},
    [path.resolve("lib/clerk-user-sync.ts")]:{syncCurrentClerkUser:async()=>assert.fail("Unexpected database sync")},
    [path.resolve("components/character-lab/CharacterLabExperience.tsx")]: { CharacterLabExperience:experience.CharacterLabExperience },
    [path.resolve("components/character-lab/character-lab.css")]: {},
    [path.resolve("components/character-lab/character-script-comparison.css")]: {},
  });
  const open = async (query: object) => renderToStaticMarkup(await lab.default({searchParams: Promise.resolve(query)}));
  userId=null;
  await assert.rejects(open({...params, userId:"private-account", returnTo:"https://other.test"}), {message: "/sign-in?redirect_url=" + encodeURIComponent(drillHref(params))});
  userId="private-account";
  const page=await open(params);
  assert.match(page, /data-mode="trace" data-char="人"/);
  assert.match(page, /1 of 4/);
  assert.match(page, /Share drill/);
  assert.match(page, /\/learn\/characters\/worksheet\?lesson=.*?drill=v1\.trace\.set/);
  assert.ok(page.includes("mandario:///" + drillHref(params).slice(1).replace("&","&amp;")));
  assert.ok(page.includes("/learn/" + lesson.slug + "?activity=" + drills.set.activity));
  assert.doesNotMatch(page, /private-account|Browse characters|How to use Character Lab/);
  const word=await open({lesson:lesson.slug, drill:"v1.memory.word.你好"});
  assert.match(word, /data-mode="memory" data-char="你"/);
  assert.match(word, /nǐ/);
  assert.match(word, /1 of 2/);
  assert.ok(word.includes("#word-" + encodeURIComponent("你好")));
  const stale=await open({lesson:lesson.slug, drill:"v1.trace.set.好我"});
  assert.match(stale, /Browse characters/);
  assert.match(stale, /\/learn\/characters\/tones/);
  assert.match(stale, /href="\/learn\/characters\/guide">.*How to use Character Lab/);
  assert.match(stale, /drill is unavailable/);
  assert.doesNotMatch(stale, /data-mode|Share drill/);
});

test("sharing honours cancellation and falls back to clipboard or a selectable link, never the active page URL", async t => {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const originalReact = Object.getOwnPropertyDescriptor(globalThis, "React");
  Object.assign(globalThis, {
    React, window:{location:{origin:"https://example.test", href:"https://example.test/?accountId=PRIVATE_ACTIVE_SESSION"}},
  });
  t.after(() => {
    for (const [key, value] of [["navigator",originalNavigator],["window",originalWindow],["React",originalReact]] as const) {
      if (value) Object.defineProperty(globalThis, key, value);
      else Reflect.deleteProperty(globalThis, key);
    }
  });
  const outcome: string[] = [];
  let feedback: string | null = null;
  const { DrillShare } = await esmock.strict(path.resolve("components/character-lab/DrillShare.tsx"), {
    react: { ...React, useState: () => [feedback, (value: string|null) => {feedback=value;}] },
  });
  const params = {lesson:"hsk1-first-connections",drill:"v1.trace.word.你好", userId:"PRIVATE_USER_FIELD"};
  const view = () => DrillShare({drill:{title:"Your first hello",params},mode:"memory"});
  const nav = {
    share: async (payload: {url:string})=>{outcome.push(payload.url);},
    clipboard: {writeText:async (text:string)=>{outcome.push("copied:"+text);}},
  };
  Object.defineProperty(globalThis,"navigator",{configurable:true,value:nav});
  const shareButton = React.Children.toArray(view().props.children).find(child =>
    React.isValidElement<{children:string;onClick:()=>Promise<void>}>(child) &&
    child.type === "button" && child.props.children === "Share drill"
  );
  assert.ok(React.isValidElement<{onClick:()=>Promise<void>}>(shareButton));
  const share = shareButton.props.onClick;
  const expected = "https://example.test" + drillHref(params,"memory");
  await share();
  assert.deepEqual(outcome,[expected]);
  nav.share = async ()=>{throw new DOMException("cancelled","AbortError");};
  await share();
  assert.deepEqual(outcome,[expected]);
  nav.share = async ()=>{throw new Error("unavailable");};
  await share();
  assert.deepEqual(outcome,[expected,"copied:"+expected]);
  assert.equal(feedback,"copied");
  nav.clipboard.writeText = async ()=>{throw new Error("permission denied");};
  await share();
  assert.equal(feedback,"manual");
  const fallback=renderToStaticMarkup(view());
  assert.ok(fallback.includes(expected.replace("&","&amp;")));
  assert.doesNotMatch(fallback,/PRIVATE_ACTIVE_SESSION|PRIVATE_USER_FIELD|(?:accountId|userId)=/);
});
