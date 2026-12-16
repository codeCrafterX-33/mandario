import assert from "node:assert/strict";
import { test } from "node:test";
import { act } from "react";
import { screen } from "./study-screen-host.mjs";
import * as nativePaths from "../src/auth/nativeReturnPath.ts";

const settle=()=>act(async()=>new Promise(done=>setTimeout(done,300)));
const source=ui=>ui.all("image").find(image=>image.source.uri.startsWith("file://"));
const loaded=ui=>act(async()=>source(ui).onLoad({source:{isAnimated:true}}));
async function open(t,options={}) {
  const requests=[],shares=[],removed=[],routes=[];
  const ui=await screen(t,"learn/characters/gif",async()=>assert.fail("unexpected network call"),{
    "expo-router": {useLocalSearchParams:()=>({characters:options.characters??"學学學"}),
      useRouter:()=>({canGoBack:()=>true,back:()=>routes.push("back"),replace:value=>routes.push(value)})},
    "@react-navigation/native": {useIsFocused:()=>true},
    "react-native-reanimated": {useReducedMotion:()=>options.reduced ?? false},
    "react-native": {useWindowDimensions:()=>({width:320,height:680,fontScale:1.6}),
      Linking:{openURL:()=>assert.fail("unexpected browser")}},
    "@/features/characters/worksheetFile": {prepareStrokeGif:async (glyphs,speed,grid,getToken,signal)=>{
      assert.equal(await getToken(),"session-test");
      requests.push({glyphs,speed,grid,signal});
      const uri="file:///cache/"+requests.length+".gif";
      const file={uri,size:3301,discard:async()=>{removed.push(uri);},
        share:async anchor=>{shares.push([uri,anchor]);return options.share?.();}};
      return options.prepare ? options.prepare(file,requests.length) : file;
    }},
    "@/components/StudioHeader": {StudioHeader:props=>{options.header?.(props);return null;}},
  });
  return {...ui,requests,shares,removed,routes};
}
test("a native GIF plays the exact file that will be shared, with editable speed, grid and back navigation",async t=>{
  let header;
  const ui=await open(t,{header:p=>{header=p;}});
  assert.ok(ui.busyLabels().includes("Preparing GIF"));
  assert.equal(ui.button(/^Share GIF$/),undefined);
  await settle();
  assert.equal(ui.requests[0].glyphs,"學学學");
  assert.equal(source(ui).autoplay,true);
  assert.equal(ui.button(/^Share GIF$/),undefined);
  await loaded(ui);
  await ui.press(/^Pause preview$/);
  assert.equal(source(ui).autoplay,false);
  await ui.press(/^Play preview$/);
  assert.equal(source(ui).autoplay,true);
  await ui.press(/^Share GIF$/);
  assert.deepEqual(ui.shares,[[source(ui).source.uri,42]]);
  assert.equal(ui.requests.length,1);
  await ui.press(/^Increase playback speed$/);
  await ui.press(/^Increase playback speed$/);
  await act(async()=>ui.all("switch")[0].onValueChange(false));
  assert.equal(source(ui),undefined);
  assert.equal(ui.button(/^Share GIF$/),undefined);
  assert.equal(ui.requests[0].signal.aborted,true);
  assert.deepEqual(ui.removed,["file:///cache/1.gif"]);
  await settle();
  assert.equal(ui.requests.length,2);
  assert.equal(ui.requests[1].speed,"1.5");
  assert.equal(ui.requests[1].grid,false);
  await loaded(ui);
  await ui.press(/^Share GIF$/);
  assert.equal(ui.shares[1][0],"file:///cache/2.gif");
  header.backTarget.goBack();
  assert.deepEqual(ui.routes,["back"]);
});
test("two exact sets stay in order, stale downloads are discarded, and Reduce Motion starts paused",async t=>{
  let late;
  const ui=await open(t,{characters:"我學国國學你你他好",reduced:true,prepare:(file,n)=>n===1
    ? new Promise(resolve=>{late=()=>resolve(file);}) : file});
  await settle();
  assert.equal(ui.requests[0].glyphs,"我學国國學你");
  await ui.press(/^Set 2/);
  await settle();
  assert.equal(ui.requests[1].glyphs,"你他好");
  await act(async()=>late());
  assert.deepEqual(ui.removed,["file:///cache/1.gif"]);
  assert.equal(source(ui).source.uri,"file:///cache/2.gif");
  assert.equal(source(ui).autoplay,false);
  await loaded(ui);
  await ui.press(/^Play preview$/);
  assert.equal(source(ui).autoplay,true);
  await ui.press(/^Share GIF$/);
  assert.deepEqual(ui.shares,[["file:///cache/2.gif",42]]);
});
test("invalid deep links never request a GIF",async t=>{
  for (const characters of ["a/../","我".repeat(13),["你","好"]]) {
    const ui=await open(t,{characters});
    assert.match(ui.text(),/Choose characters/);
    assert.equal(ui.button(/^Share GIF$/),undefined);
    assert.deepEqual(ui.requests,[]);
  }
});
test("decode errors and failures allow retry but cannot share a static or stale frame",async t=>{
  let count=0;
  const ui=await open(t,{prepare:(file,n)=>{if(n===1) throw Error("offline"); return file;},
    share:()=>{if(++count===1)throw Error("cancelled by extension");}});
  await settle();
  await ui.press(/^Try again$/);
  await settle();
  await act(async()=>source(ui).onLoad({source:{isAnimated:false}}));
  assert.equal(ui.button(/^Share GIF$/),undefined);
  await ui.press(/^Try again$/);
  await settle();
  await loaded(ui);
  await ui.press(/^Share GIF$/);
  assert.match(ui.text(),/Couldn’t share/);
  await ui.press(/^Share GIF$/);
  assert.doesNotMatch(ui.text(),/Couldn’t share/);
  assert.equal(ui.requests.length,3);
});
test("after authentication only the requested glyphs survive, without attempt or learner fields",async t=>{
  const routes=[];
  const auth={useMandarioAuth:()=>({isConfigured:true,isLoaded:true,userId:null})};
  await screen(t,"learn/characters/gif",async()=>assert.fail("unexpected network call"),{
    "expo-router": {useLocalSearchParams:()=>({characters:"學你學",attemptId:"private",lesson:"other"}),
      usePathname:()=>"/learn/characters/gif",Redirect:({href})=>{routes.push(href);return null;}},
    "./nativeReturnPath":nativePaths,"./AuthProvider":auth,"@/auth/AuthProvider":auth,
    "@/features/characters/worksheetFile":{},
  },{"@/auth/withLearningAccess":"../src/auth/withLearningAccess.tsx"});
  assert.equal(routes[0].pathname,"/(auth)/sign-in");
  const resume=new URL(routes[0].params.returnTo,"https://example.test");
  assert.equal(resume.pathname,"/learn/characters/gif");
  assert.deepEqual([...resume.searchParams],[["characters","學你學"]]);
});
