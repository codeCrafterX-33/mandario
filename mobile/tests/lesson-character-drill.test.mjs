import { test } from "node:test";
import assert from "node:assert/strict";
import { act } from "react";
import { readFileSync } from "node:fs";
import { screen } from "./study-screen-host.mjs";
import { openLesson } from "./lesson-screen-host.mjs";
import { characterLabCatalogue } from "../../lib/character-lab-corpus.ts";
import { drillHref, drillParams } from "../../lib/character-drill.ts";
import * as nativePaths from "../src/auth/nativeReturnPath.ts";

const lesson = JSON.parse(readFileSync(new URL("../../content/course/hsk-1/lessons/lesson-01.json", import.meta.url),"utf8"));
const set = {activity:lesson.steps.find(s=>s.kind==="characters").id, prompts: lesson.characters.map(({hanzi:id,pinyin,meaning})=>({id,pinyin,meaning}))};
const word = {activity:lesson.steps.find(s=>s.kind==="words").id, prompts:set.prompts.slice(1,3)};
const characterDrills = {set, words:{"你好":word}};
const params = drillParams(lesson.slug, set);
const wordParams = drillParams(lesson.slug, word, "你好");
const data = {lesson,characterDrills,completedSteps:[],savedWords:[]};

test("a character activity and a Word Pocket entry open their ordered drills without collecting a stamp", async t=>{
  for (const [kind, name, expected] of [["characters", /Practise this lesson.s characters/, params], ["words", /Write 你好/, wordParams]]) {
    const routes=[];
    const ui = await openLesson(t,"hsk-1","01",kind,{ navigate:route=>routes.push(route), data:{characterDrills} });
    await ui.press(name);
    assert.deepEqual(routes,[{pathname:"/learn/characters", params:expected}]);
    assert.deepEqual(ui.stampRequests,[]);
  }
});

test("authentication sends back the exercise only, never unrelated route fields", async t=>{
  const routes=[];
  const auth={useMandarioAuth:()=>({isConfigured:true,isLoaded:true,userId:null})};
  await screen(t,"learn/characters",async()=>assert.fail("unexpected network request"),{
    "expo-router": {useLocalSearchParams:()=>({...params,attemptId:"private"}),usePathname:()=>"/learn/characters",Redirect:({href})=>{routes.push(href);return null;}},
    "./nativeReturnPath":nativePaths,"./AuthProvider":auth,"@/auth/AuthProvider":auth,
  },{"@/auth/withLearningAccess":"../src/auth/withLearningAccess.tsx"});
  assert.deepEqual(routes,[{pathname:"/(auth)/sign-in",params:{returnTo:drillHref(params)}}]);
});

async function launch(t, routeParams, previous={}, platform="ios") {
  const writes=[], shares=[], routes=[], opened=[];
  const ui=await screen(t,"learn/characters",async(url, options)=>{
    if(url==="/api/mobile/characters") return {catalogue:characterLabCatalogue.slice(0,5),levelOrder:{1:["人","你","好","我"]}};
    if(url==="/api/mobile/courses/"+lesson.slug) { assert.equal(options.token,"session-test"); return data; }
    if(url.startsWith("/api/learn/characters/progress?")) return {progress:{"人":{nextReviewAt:1}}};
    if(url.startsWith("/character-lab/strokes/")) return JSON.parse(readFileSync(new URL("../../public"+url,import.meta.url),"utf8"));
    if(url==="/api/learn/characters/progress") {
      writes.push(options.body);
      return {acceptedOperationIds:[options.body.attempts[0].operationId]};
    }
    assert.fail(url);
  },{
    "@react-native-async-storage/async-storage":{getAllKeys:async()=>[],setItem:async()=>{},removeItem:async()=>{}},
    "react-native":{Platform:{OS:platform},Linking:{openURL:async url=>opened.push(url)},Share:{share:async content=>shares.push(content)},useWindowDimensions:()=>({width:320,height:680,fontScale:1.6})},
    "expo-router":{useLocalSearchParams:()=>routeParams,useRouter:()=>({replace:href=>routes.push(href),push:href=>routes.push(href)})},
    "@/components/usePreviousPage":{usePreviousPage:()=>({...previous,goBack:()=>routes.push("back")})},
  });
  return {...ui,writes,shares,routes,opened};
}
test("the first character is prescribed even when reviewed; share does not include personal progress and a retry uses glyph identity",async t=>{
  const ui=await launch(t,{...params,attemptId:"private"},{routeName:"learn/[slug]",routeSlug:lesson.slug});
  assert.match(ui.text(),/1 of 4/);
  assert.equal(ui.all("canvas")[0].mode,"trace");
  assert.match(ui.text(),/rén/);
  await ui.press(/^Try from memory$/);
  await ui.press(/^Share drill$/);
  await ui.press(/^Print handwriting worksheet$/);
  assert.equal(ui.routes.pop(),drillHref(params,"memory").replace("/characters?","/characters/worksheet?"));
  assert.deepEqual(ui.opened,[]);
  assert.deepEqual(ui.writes,[]);
  assert.ok(JSON.stringify(ui.shares).includes(drillHref(params,"memory")));
  assert.doesNotMatch(JSON.stringify(ui.shares),/learner|private|attemptId|token/);
  await act(async()=>ui.all("canvas")[0].onComplete(false));
  assert.equal(ui.writes[0].attempts[0].characterId,"人");
  assert.equal(ui.writes[0].attempts[0].outcome,"unaided");
  await ui.press(/^Next character$/);
  assert.match(ui.text(),/nǐ/);
  assert.equal(ui.all("canvas")[0].mode,"trace");
  await ui.press(/Back to lesson/);
  assert.deepEqual(ui.routes,["back"]);
});

test("a shared word opens on a cold start and falls back to its own activity; stale drills browse instead",async t=>{
  const ui=await launch(t,{...wordParams,drill:"v1.memory.word.你好"});
  assert.equal(ui.all("canvas")[0].mode,"write");
  assert.match(ui.text(),/1 of 2/);
  assert.doesNotMatch(ui.text(),/你好/);
  await ui.press(/Back to lesson/);
  assert.deepEqual(ui.routes,[{pathname:"/learn/[slug]",params:{slug:lesson.slug,activity:word.activity,word:"你好"}}]);
  const stale=await launch(t,{...wordParams,drill:"v1.trace.word.银行"});
  assert.match(stale.text(),/drill is unavailable/);
  assert.match(stale.text(),/Tone contrast/);
  assert.equal(stale.all("canvas").length,0);
  assert.deepEqual(stale.writes,[]);
});

test("the Character Lab worksheet launcher opens the generator and prefills a watched glyph without touching progress", async t=>{
  const ui=await launch(t,{});
  await ui.press(/^Make a handwriting worksheet$/);
  assert.equal(ui.routes[0],"/learn/characters/worksheet");
  await ui.press(/^Practise 你/);
  await ui.press(/^Print worksheet$/);
  assert.equal(new URL(ui.routes[1],"https://example.test").searchParams.get("characters"),"你");
  assert.deepEqual(ui.opened,[]);
  assert.doesNotMatch(ui.text(),/Opens in browser/);
  await ui.press(/^Download animated GIF$/);
  const gif = new URL(ui.routes.at(-1),"https://example.test");
  assert.deepEqual(ui.opened,[]);
  assert.equal(gif.pathname,"/learn/characters/gif");
  assert.equal(gif.searchParams.get("characters"),"你");
  assert.equal(gif.hash,"");
  await ui.press(/^From memory$/);
  assert.doesNotMatch(ui.text(),/Print worksheet/);
  assert.doesNotMatch(ui.text(),/Download animated GIF/);
  assert.deepEqual(ui.writes,[]);
});

test("a lesson drill opens GIF download for the ordered set only in Watch mode", async t=>{
  const ui=await launch(t,params);
  assert.doesNotMatch(ui.text(),/Download animated GIF/);
  await ui.press(/^Watch$/);
  await ui.press(/^Download animated GIF$/);
  const gif = new URL(ui.routes.at(-1),"https://example.test");
  assert.deepEqual(ui.opened,[]);
  assert.equal(gif.pathname,"/learn/characters/gif");
  assert.equal(gif.searchParams.get("characters"),set.prompts.map(prompt=>prompt.id).join(""));
  assert.equal(gif.hash,"");
  assert.deepEqual(ui.writes,[]);
});

test("Android preserves the web GIF editor handoff with a visible browser hint", async t=>{
  const ui=await launch(t,params,{},"android");
  await ui.press(/^Watch$/);
  assert.equal(ui.button(/^Download animated GIF$/)?.accessibilityHint,"Opens in a browser");
  assert.match(ui.text(),/Download animated GIF Opens in browser/);
  await ui.press(/^Download animated GIF$/);
  const gif = new URL(ui.opened[0]);
  assert.equal(gif.pathname,"/learn/characters/worksheet");
  assert.equal(gif.searchParams.get("characters"),set.prompts.map(prompt=>prompt.id).join(""));
  assert.equal(gif.hash,"#stroke-gif");
  assert.deepEqual(ui.writes,[]);
});
