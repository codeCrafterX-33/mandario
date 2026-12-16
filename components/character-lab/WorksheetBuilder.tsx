"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { StrokeGifExport } from "./StrokeGifExport";
import { WorksheetActions } from "./WorksheetActions";
import { WorksheetCharacterPicker } from "./WorksheetCharacterPicker";
import type { WorksheetPreviewResult } from "@/lib/worksheet-preview";
import { parseWorksheetCharacters, worksheetHref, worksheetLocalDay, worksheetPath, worksheetPreviewHref, worksheetSize, type PaperSize } from "@/lib/worksheet-input";

type PaperOptions = {size:PaperSize; pinyin:boolean; art:boolean; day:string; page:number};
type InputError = NonNullable<ReturnType<typeof parseWorksheetCharacters>["error"]>;
const messages: Record<InputError,string> = {
  empty:"Enter at least one Chinese character.",
  invalid:"Use Chinese characters only. Spaces and line breaks are fine.",
  limit:"Enter up to 12 Chinese characters.",
};

export function WorksheetBuilder({initialText,initialOptions,initialResult,initialError}: {
  initialText:string;
  initialOptions:PaperOptions;
  initialResult:WorksheetPreviewResult|null;
  initialError?:InputError;
}) {
  const [text,setText] = useState(initialText);
  const [options,setOptions] = useState(initialOptions);
  const [composing,setComposing] = useState(false);
  const [delay,setDelay] = useState(250);
  const [retry,setRetry] = useState(0);
  const input = parseWorksheetCharacters(text);
  const request = input.characters ? worksheetPreviewHref({...options,characters:input.characters}) : null;
  const key = request ? request + "#" + retry : null;
  const [snapshot,setSnapshot] = useState(() => initialResult ? {key,result:initialResult} : null);
  const matchedKey = snapshot?.key;
  const current = !composing && key && matchedKey===key ? snapshot?.result : null;
  const ready = current?.status==="ready" ? current : null;
  const pending = Boolean(request && !current) || composing;
  const lastReady = pending && snapshot?.result.status==="ready" ? snapshot.result : null;

  useEffect(() => {
    if (!request || !key || composing || matchedKey===key) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(request,{signal:controller.signal,redirect:"error",cache:"no-store"});
        if (!response.ok) throw new Error("Preview load failed");
        const result = await response.json() as WorksheetPreviewResult;
        if (!controller.signal.aborted) setSnapshot({key,result});
      } catch {
        if (!controller.signal.aborted) setSnapshot({key,result:{status:"unavailable"}});
      }
    },delay);
    return ()=>{controller.abort();window.clearTimeout(timer);};
  },[request,key,composing,matchedKey,delay]);

  useEffect(()=>{
    const updateDay=()=>{
      const day=worksheetLocalDay();
      setOptions(before=>before.day===day ? before:{...before,day});
    };
    updateDay();
    window.addEventListener("focus",updateDay);
    const timer=window.setInterval(updateDay,60_000);
    return ()=>{window.removeEventListener("focus",updateDay);window.clearInterval(timer);};
  },[]);

  function change(patch: Partial<PaperOptions>) {
    setDelay(100);
    setOptions(before=>({...before,...patch}));
  }

  function edit(next:string, fromPicker:boolean) {
    setDelay(fromPicker ? 70: 250);
    setOptions(options=>options.page===1 ? options : {...options,page:1});
    setText(next);
  }

  const error = current?.status==="unsupported"
    ? `No stroke model for ${current.characters.join("、")}. Remove those characters to continue.`
    : !composing && input.error && input.error!=="empty" ? messages[input.error]
    : !composing && text===initialText && initialError ? messages[initialError] : null;
  const failed = current?.status==="unavailable" || current?.status==="art-unavailable";
  const selected = input.characters ?? [];
  const pdfHref = ready ? worksheetHref({...options,characters:selected,pdf:true}) : null;
  const sample = ready ?? lastReady;

  return <div className="worksheet-layout worksheet-generator">
    <div className="worksheet-controls">
      <h1>Handwriting worksheets</h1>
      <p>Make a practice sheet with numbered strokes, tracing guides and space to write from memory.</p>
      <form className="worksheet-form" method="get" action={worksheetPath+"#worksheet-preview"}
        onSubmit={event=>{event.preventDefault();if (failed) setRetry(n=>n+1);}}>
        <input type="hidden" name="day" value={options.day} />
        <WorksheetCharacterPicker text={text} onEdit={edit} onComposition={setComposing} error={error}/>
        <div className="worksheet-field">
          <label htmlFor="worksheet-paper-size">Paper size</label>
          <select id="worksheet-paper-size" name="size" value={options.size} onChange={event=>change({size:worksheetSize(event.target.value)})}>
            <option value="a4">A4</option><option value="letter">US Letter</option>
          </select>
        </div>
        <div className="worksheet-field worksheet-reading">
          <label><input type="checkbox" name="pinyin" value="1" checked={options.pinyin} onChange={event=>change({pinyin:event.target.checked})}
            aria-describedby="worksheet-pinyin-hint" /> Add pinyin</label>
          <p id="worksheet-pinyin-hint">Shown only where Mandario can verify a single reading.</p>
          <label><input type="checkbox" name="art" value="1" checked={options.art} onChange={event=>change({art:event.target.checked})} /> Include Mandario artwork</label>
        </div>
        <noscript><button className="character-lab-primary" type="submit">Preview worksheet</button></noscript>
      </form>
      <footer className="character-lab-attribution">
        <a href="/character-lab/strokes/NOTICE.txt" target="_blank" rel="noreferrer">Stroke data and license</a>
      </footer>
    </div>
    <section className="worksheet-preview" id="worksheet-preview" aria-labelledby="worksheet-preview-title" tabIndex={-1}>
      <div className="worksheet-preview-head">
        <div>
          <h2 id="worksheet-preview-title">Print preview</h2>
          {ready && <p>{selected.length} {selected.length===1 ? "character":"characters"} · {ready.pages} {ready.pages===1?"page":"pages"} · {options.size==="a4" ? "A4":"US Letter"}</p>}
          {pending && <p role="status">Updating preview…</p>}
        </div>
        {pdfHref && <div className="worksheet-actions">
          <WorksheetActions key={pdfHref} href={pdfHref}/>
          <StrokeGifExport id="stroke-gif" characters={selected}/>
        </div>}
      </div>
      <div aria-busy={pending}>
        {ready && ready.pages>1 && <nav className="worksheet-page-links" aria-label="Preview page">
          {Array.from({length:ready.pages},(_,index)=>{
            const page=index+1;
            return <a key={page} className="character-lab-secondary" href={worksheetHref({...options,characters:selected,page})+"#worksheet-preview"}
              aria-current={page===ready.page ? "page":undefined} aria-label={`Page ${page}`} onClick={event=>{
                if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0) return;
                event.preventDefault();change({page});
              }}>{page}</a>;
          })}
        </nav>}
        {ready && <>
          <p className="worksheet-glyph-line" lang="zh" aria-label={`Characters on page ${ready.page}`}>{ready.rows.map(row=>row.hanzi).join("、")}</p>
          {options.pinyin && (ready.rows.some(row=>row.pinyin)
            ? <ul className="worksheet-readings" aria-label="Verified pinyin on this page">
              {ready.rows.map((row,index)=>row.pinyin && <li key={index}><span lang={row.traditional ? "zh-Hant":"zh-Hans"}>{row.hanzi}</span> <span lang="zh-Latn-pinyin">{row.pinyin}</span></li>)}
            </ul>
            : <p className="worksheet-unavailable-readings">No verified single readings on this page.</p>)}
        </>}
        {sample ? <figure className={"worksheet-paper"+(pending?" worksheet-stale":"")} aria-hidden={pending || undefined}>
          <Image unoptimized src={sample.image} width={sample.width} height={sample.height}
            alt={ready ? `Page ${ready.page}: stroke order, tracing guides and blank writing squares for ${ready.rows.map(row=>row.hanzi).join("、")}.` : ""} />
        </figure> : pending ? <div className="worksheet-paper worksheet-live-skeleton" aria-hidden="true"><span/><span/><span/><span/></div>
          : <div className="worksheet-empty">
            <div className="worksheet-empty-guide" aria-hidden="true"><span>永</span></div>
            <p role="status">{error ? "Edit your list to preview all of your characters." :
              current?.status==="art-unavailable" ? "The artwork didn’t load. Try a plain sheet." :
              failed ? "Couldn’t load the worksheet preview." : "Add characters to see how they’ll look on paper."}</p>
            {failed && <button type="button" className="character-lab-secondary" onClick={()=>{setDelay(0);setRetry(n=>n+1);}}>Retry preview</button>}
          </div>}
      </div>
    </section>
  </div>;
}
