import assert from "node:assert/strict";
import { test } from "node:test";
import { act } from "react";
import { screen } from "./study-screen-host.mjs";
import * as nativePaths from "../src/auth/nativeReturnPath.ts";

const root = "/api/mobile/characters/worksheet";
const elapsed = async (ms=310) => act(async()=>new Promise(done=>setTimeout(done,ms)));
const url = href => new URL(href,"https://mandario.test");
function requestError(message,status) { return Object.assign(Error(message),{status}); }
function fixture(search, image="test") {
  const rows=[...(search.get("characters") || "人你好我")].map(hanzi=>({hanzi,pinyin:"",traditional:hanzi==="學"}));
  return {status:"ready",source:search.has("lesson") ? "lesson" : "custom",title:"First connections",
    rows, image:"data:image/png;base64,"+image, width:840,height:1087,page:1,pages:1};
}
const setup = (t,respond,options={}) => {
  const requests=[], shares=[], routes=[];
  return screen(t,"learn/characters/worksheet",async(path,request)=>{
    assert.equal(request.token,"session-test");
    assert.ok(path.startsWith(root+"/"));
    requests.push({url:url(path),request});
    return respond(url(path), request);
  },{
    "expo-router": {useLocalSearchParams:()=>options.params ?? {},useRouter:()=>({
      canGoBack:()=>Boolean(options.hasBack),back:()=>routes.push("back"),replace:value=>routes.push(value),push:value=>routes.push(value),
    })},
    "react-native": { useWindowDimensions:()=>({width:320,height:680,fontScale:1.6}), Linking:{openURL:()=>assert.fail("unexpected browser")} },
    "@/features/characters/worksheetFile": { shareWorksheetPdf:async (...args)=>{ shares.push(args);return options.share?.(...args); } },
    "@/components/StudioHeader": { StudioHeader: props => { options.setHeader?.(props);return null; } },
  }).then(ui=>({...ui,requests,shares,routes}));
};
const type = (ui,label,value) => act(async()=>ui.all("input").find(input=>input.accessibilityLabel===label).onChangeText(value));
const flip = (ui,label,value) => act(async()=>ui.all("switch").find(field=>field.accessibilityLabel===label).onValueChange(value));

test("native picker and manual editing drive a debounced preview; stale pages cannot be shared",async t=>{
  let finishOld;
  let oldSignal;
  const ui=await setup(t,(target,{signal})=>{
    if (target.pathname.endsWith("/search")) return [{hanzi:"學",pinyin:"xué",meaning:"learn",traditional:true,strokeCount:16}];
    if (!target.searchParams.has("size")) { oldSignal=signal;return new Promise(resolve=>{finishOld=()=>resolve(fixture(target.searchParams,"old"));}); }
    return fixture(target.searchParams,"fresh");
  });
  assert.match(ui.text(),/Handwriting worksheet/);
  assert.equal(ui.button(/^Share PDF$/),undefined);
  assert.deepEqual(ui.requests,[]);
  await type(ui,"Find a character","learn");
  await elapsed();
  await ui.press(/^Add 學, xué, learn$/);
  assert.equal(ui.all("input").find(field=>field.accessibilityLabel==="Worksheet characters").value,"學");
  assert.equal(ui.button(/^Share PDF$/),undefined);
  await elapsed(100);
  await ui.press(/^US Letter$/);
  await flip(ui,"Pinyin",true);
  await flip(ui,"Mandario artwork",true);
  assert.equal(ui.button(/^Share PDF$/),undefined);
  assert.equal(oldSignal.aborted,true);
  await elapsed(110);
  await act(async()=>finishOld());
  assert.ok(ui.all("image").some(image=>image.source.uri==="data:image/png;base64,fresh"));
  assert.equal(ui.all("image").some(image=>image.source.uri==="data:image/png;base64,old"),false);
  await ui.press(/^Share PDF$/);
  const [path,size,getToken]=ui.shares[0];
  assert.equal(url(path).pathname,root+"/pdf");
  assert.equal(size,"letter");
  assert.equal(await getToken(),"session-test");
  assert.equal(url(path).searchParams.get("characters"),"學");
  assert.equal(url(path).searchParams.get("art"),"1");
  assert.equal(url(path).searchParams.get("pinyin"),"1");
  assert.match(url(path).searchParams.get("day"),/^\d{4}-\d{2}-\d{2}$/);
  await type(ui,"Worksheet characters","學 学 学");
  assert.equal(ui.button(/^Share PDF$/),undefined);
  await elapsed();
  assert.equal(ui.requests.at(-1).url.searchParams.get("characters"),"學学学");
  assert.equal(ui.requests.at(-1).url.searchParams.get("size"),"letter");
  await type(ui,"Worksheet characters","學".repeat(13));
  await elapsed();
  assert.equal(ui.button(/^Add 學/),undefined);
  assert.equal(ui.button(/^Share PDF$/),undefined);
  assert.match(ui.text(),/Use up to twelve characters/);
});

test("native lesson prefill preserves lesson reading, opens matching back path, and allows a custom sheet",async t=>{
  let header;
  const ui=await setup(t,target=>fixture(target.searchParams),{
    params:{lesson:"hsk1-first-connections",drill:"v1.trace.set.人你好我"},
    setHeader:props=>{header=props;},
  });
  assert.equal(ui.all("input").find(field=>field.accessibilityLabel==="Worksheet characters").value,"人你好我");
  assert.equal(ui.all("switch").find(field=>field.accessibilityLabel==="Pinyin").value,true);
  await elapsed(105);
  assert.match(ui.text(),/First connections/);
  await ui.press(/^Share PDF$/);
  assert.equal(url(ui.shares[0][0]).searchParams.get("drill"),"v1.trace.set.人你好我");
  await flip(ui,"Pinyin",false);
  await elapsed(105);
  assert.equal(ui.requests.at(-1).url.searchParams.get("pinyin"),"0");
  await type(ui,"Worksheet characters","人你");
  await elapsed();
  assert.equal(ui.requests.at(-1).url.searchParams.get("lesson"),null);
  assert.equal(ui.requests.at(-1).url.searchParams.get("characters"),"人你");
  header.backTarget.goBack();
  assert.match(ui.routes[0],/^\/learn\/characters\?lesson=hsk1-first-connections&drill=v1.trace.set./);
});

test("a failed preview can be retried; draft edits cancel an export in flight",async t=>{
  let success=false;
  let signal;
  const ui=await setup(t,target=>{
    if (!success) throw requestError("The artwork didn’t load. Try a plain sheet.",503);
    return fixture(target.searchParams);
  },{params:{characters:"你",art:"1"},share:(_path,_size,_token,s)=>new Promise(resolve=>{
    signal=s;s.addEventListener("abort",resolve,{once:true});
  })});
  await elapsed(105);
  assert.match(ui.text(),/artwork didn’t load/);
  assert.equal(ui.button(/^Share PDF$/),undefined);
  success=true;
  await ui.press(/^Retry preview$/);
  await elapsed(105);
  await ui.press(/^Share PDF$/);
  assert.ok(signal && !signal.aborted);
  await type(ui,"Worksheet characters","你我");
  assert.equal(signal.aborted,true);
  await elapsed();
  assert.ok(ui.button(/^Share PDF$/));
  assert.doesNotMatch(ui.text(),/Couldn’t prepare the PDF/);
  await type(ui,"Worksheet characters","word");
  assert.match(ui.text(),/Chinese characters and spaces only/);
  assert.equal(ui.button(/^Share PDF$/),undefined);
});

test("sign-in returns to the requested worksheet without accepting unrelated fields",async t=>{
  const routes=[];
  const auth={useMandarioAuth:()=>({isConfigured:true,isLoaded:true,userId:null})};
  await screen(t,"learn/characters/worksheet",async()=>assert.fail("unexpected network request"),{
    "expo-router": {useLocalSearchParams:()=>({characters:"學你學",size:"letter",art:"1",attemptId:"private"}),
      usePathname:()=>"/learn/characters/worksheet",Redirect:({href})=>{routes.push(href);return null;}},
    "./nativeReturnPath":nativePaths,"./AuthProvider":auth,"@/auth/AuthProvider":auth,
    "@/features/characters/worksheetFile":{},
  },{"@/auth/withLearningAccess":"../src/auth/withLearningAccess.tsx"});
  assert.equal(routes[0].pathname,"/(auth)/sign-in");
  const resume=url(routes[0].params.returnTo);
  assert.equal(resume.pathname,"/learn/characters/worksheet");
  assert.equal(resume.searchParams.get("characters"),"學你學");
  assert.equal(resume.searchParams.get("size"),"letter");
  assert.equal(resume.searchParams.get("art"),"1");
  assert.doesNotMatch(resume.search,/private|attemptId/);
});

test("GIF preview opens inside the iPhone app with every worksheet row, including other pages",async t=>{
  const ui=await setup(t,target=>fixture(target.searchParams));
  assert.equal(ui.button(/^Download animated GIF$/),undefined);
  await type(ui,"Worksheet characters","學 学 学 你 国 國 好 我");
  assert.equal(ui.button(/^Download animated GIF$/),undefined);
  await elapsed();
  await ui.press(/^Download animated GIF$/);
  const target=url(ui.routes[0]);
  assert.equal(target.pathname,"/learn/characters/gif");
  assert.deepEqual([...target.searchParams],[["characters","學学学你国國好我"]]);
  assert.deepEqual(ui.shares,[]);
  await type(ui,"Worksheet characters","學学7");
  assert.equal(ui.button(/^Download animated GIF$/),undefined);
});
