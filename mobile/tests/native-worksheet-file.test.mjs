import assert from "node:assert/strict";
import { test } from "node:test";
import * as worksheetInput from "../../lib/worksheet-input.ts";
import { loadModule } from "./study-screen-host.mjs";
const worksheetApiPath="/api/mobile/characters/worksheet";
const path=worksheetApiPath+"/pdf?characters=%E4%BD%A0&size=letter";
function fixture(options={}) {
  const calls=[];
  const { shareWorksheetPdf, prepareStrokeGif }=loadModule("../src/features/characters/worksheetFile.ts",{
    "../../../../lib/worksheet-input":worksheetInput,
    "../../../../lib/worksheet-request":{worksheetApiPath},
    "expo-crypto":{randomUUID:()=>"test-id"},
    "@/api/client":{assetUrl:value=>new URL(value,"https://mandario.test").href},
    "react-native":{Share:{share:async (item,opts)=>{calls.push(["share",item,opts]);return options.share?.() ?? {action:"dismissedAction"};}}},
    "expo-file-system":{
      cacheDirectory:"file:///cache/",
      makeDirectoryAsync:async file=>calls.push(["mkdir",file]),
      createDownloadResumable:(url,uri,config,progress)=>({
        downloadAsync:async()=>{calls.push(["download",url,uri,config]);return options.download
          ? options.download(progress) : {status:200,headers:{"Content-Type":"application/pdf"}};},
        cancelAsync:async()=>{calls.push(["cancel"]);},
      }),
      FileSystemSessionType:{FOREGROUND:"foreground"},
      EncodingType:{Base64:"base64"},
      getInfoAsync:async()=>({exists:true,isDirectory:false,size:options.size ?? 1024}),
      readAsStringAsync:async (uri,params)=>{ calls.push(["read",uri,params]);return params.position ? options.end ?? "Ow==" : options.magic ?? "JVBERi0="; },
      deleteAsync:async (file,option)=>calls.push(["cleanup",file,option]),
    },
  });
  const control=new AbortController();
  return {calls,control,gif:(characters="學学學",speed="1.25")=>prepareStrokeGif(characters,speed,false,async()=>"fixture-token",control.signal),run:(href=path)=>shareWorksheetPdf(href,"letter",async()=>"fixture-token",control.signal,42)};
}
test("iOS sends the actual PDF URL to Share after authenticated bounded download, then deletes the private copy",async()=>{
  const f=fixture();
  await f.run();
  const workspace="file:///cache/mandario-worksheet-test-id/";
  const file=workspace+"mandario-handwriting-letter.pdf";
  const {calls}=f;
  assert.deepEqual(calls[0],["mkdir",workspace]);
  assert.deepEqual(calls[1],["download","https://mandario.test"+path,file,{
    headers:{Accept:"application/pdf",Authorization:"Bearer fixture-token"},sessionType:"foreground",
  }]);
  assert.deepEqual(calls[2],["read",file,{encoding:"base64",position:0,length:5}]);
  assert.deepEqual(calls[3],["share",{url:file},{subject:"Mandario handwriting worksheet",anchor:42}]);
  assert.deepEqual(calls.at(-1),["cleanup",workspace,{idempotent:true}]);
});
test("never shares HTML, corrupt files, overlarge files, or another host",async()=>{
  for (const options of [{magic:"404"}, {size:17*1024*1024},{download:async()=>({status:200,mimeType:"text/html"})}]) {
    const f=fixture(options);
    await assert.rejects(f.run(),/Couldn’t prepare the PDF/);
    assert.ok(f.calls.some(([kind])=>kind==="cleanup"));
    assert.ok(!f.calls.some(([kind])=>kind==="share"));
  }
  const remote=fixture();
  await assert.rejects(remote.run("https://other.test"+path),/Couldn’t prepare the PDF/);
  assert.deepEqual(remote.calls,[]);
});
test("editing during download aborts and removes partial files without opening system Share",async()=>{
  let started, finish;
  const transfer=new Promise(resolve=>{finish=resolve;});
  const downloading=new Promise(resolve=>{started=resolve;});
  const f=fixture({download:()=>{started();return transfer;}});
  const result=f.run();
  await downloading;
  f.control.abort();
  await assert.rejects(result,/Couldn’t prepare the PDF/);
  finish({status:200,mimeType:"application/pdf"});
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.ok(f.calls.some(([kind])=>kind==="cancel"));
  assert.equal(f.calls.filter(([kind])=>kind==="cleanup").length,2);
  assert.ok(!f.calls.some(([kind])=>kind==="share"));
});

const validGif={magic:"R0lGODlh", download:async()=>({status:200,mimeType:"image/gif"})};
test("a prepared GIF stays private through preview and native share, then is discarded",async()=>{
  let finish;
  const f=fixture({...validGif,share:()=>new Promise(resolve=>{finish=resolve;})});
  const file=await f.gif();
  const [,href,local,options]=f.calls[1];
  const url=new URL(href);
  assert.equal(url.pathname,worksheetApiPath+"/gif");
  assert.deepEqual([...url.searchParams],[["characters","學学學"],["speed","1.25"],["grid","0"]]);
  assert.deepEqual(options.headers,{Accept:"image/gif",Authorization:"Bearer fixture-token"});
  assert.equal(local,file.uri);
  assert.match(decodeURIComponent(file.uri),/^file:.*Mandario-學学學[.]gif$/);
  assert.equal(file.size,1024);
  assert.equal(f.calls.some(([kind])=>kind==="share"),false);
  const sharing=file.share(42);
  assert.deepEqual(f.calls.at(-1),["share",{url:local},{subject:"Mandario stroke order",anchor:42}]);
  await file.discard();
  assert.equal(f.calls.some(([kind])=>kind==="cleanup"),false);
  finish({action:"dismissedAction"});
  await sharing;
  assert.equal(f.calls.at(-1)[0],"cleanup");
  await assert.rejects(file.share(42));
  assert.equal(f.calls.filter(([kind])=>kind==="share").length,1);
});
test("a partial GIF, fake MIME, wrong header, very large size or missing session is not exportable",async()=>{
  for(const bad of [{end:"AA=="},{magic:"JVBERi0="},{size:3},{size:64*1024*1024},
    {download:async()=>({status:200,mimeType:"text/html"})},{download:async()=>({status:401})}]) {
    const f=fixture({...validGif,...bad});
    await assert.rejects(f.gif(),/Couldn’t prepare|Sign in/);
    assert.equal(f.calls.at(-1)[0],"cleanup");
    assert.equal(f.calls.some(([kind])=>kind==="share"),false);
  }
  for (const [characters,speed] of [["../../bad","1"],["一二三四五六七","1"],["學","0"],["","1"]]) {
    const f=fixture(validGif);
    await assert.rejects(f.gif(characters,speed));
    assert.deepEqual(f.calls,[]);
  }
});
