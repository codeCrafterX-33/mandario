"use client";

import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { WorksheetSearchResult } from "@/lib/worksheet-character-search";
import {
  appendWorksheetCharacters, parseWorksheetCharacters, worksheetCharacterLimit,
  worksheetHanzi, worksheetPath, worksheetSearchLimit, worksheetTextLimit,
} from "@/lib/worksheet-input";

type SearchState =
  | { term: string; status: "ready"; rows: WorksheetSearchResult[] }
  | { term: string; status: "error" };

export function WorksheetCharacterPicker({text,error,onEdit,onComposition}: {
  text:string; error:string|null; onEdit:(text:string,fromPicker:boolean)=>void; onComposition:(active:boolean)=>void;
}) {
  const [query, setQuery] = useState("");
  const [response, setResponse] = useState<SearchState | null>(null);
  const [retry, setRetry] = useState(0);
  const [announcement,setAnnouncement] = useState("");
  const resultFirst = useRef<HTMLButtonElement>(null);
  const term = query.trim();
  const visible = term && response?.term === term ? response : null;
  const count = Array.from(text).filter(hanzi => worksheetHanzi.test(hanzi)).length;
  const maxed = count >= worksheetCharacterLimit;
  const textCheck = parseWorksheetCharacters(text);
  const inputError = error;

  useEffect(() => {
    if (!term) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(worksheetPath + "/search?" + new URLSearchParams({ q: term }), {
          signal: controller.signal, cache: "no-store", redirect: "error",
        });
        if (!res.ok) throw new Error("Character search unavailable");
        const rows = await res.json() as WorksheetSearchResult[];
        if (!controller.signal.aborted) setResponse({ term, status: "ready", rows });
      } catch {
        if (!controller.signal.aborted) setResponse({ term, status: "error" });
      }
    }, 150);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [term, retry]);

  function add(glyphs: string) {
    const next = appendWorksheetCharacters(text, glyphs);
    if (!next) {
      setAnnouncement(textCheck.error === "invalid"
        ? "Remove punctuation or other non-Chinese text before adding a character."
        : "There’s no room to add that selection. Remove a character to make space.");
      return;
    }
    onEdit(next,true);
    setAnnouncement(`Added ${glyphs}. ${count + Array.from(glyphs).length} of ${worksheetCharacterLimit} characters.`);
  }

  return <div className="worksheet-entry">
    <div className="worksheet-field">
      <div className="worksheet-entry-label">
        <label htmlFor="worksheet-characters">Chinese characters</label>
        <span id="worksheet-character-count" aria-label={`${count} of ${worksheetCharacterLimit} characters`}>
          {count} / {worksheetCharacterLimit}
        </span>
      </div>
      <textarea id="worksheet-characters" name="characters" lang="zh" rows={2}
        maxLength={worksheetTextLimit} value={text} onChange={event => { onEdit(event.target.value,false); setAnnouncement(""); }}
        onCompositionStart={()=>onComposition(true)} onCompositionEnd={event=>{onEdit(event.currentTarget.value,false);onComposition(false);}}
        placeholder="你好" autoComplete="off" spellCheck={false} aria-invalid={inputError ? true : undefined}
        aria-describedby={"worksheet-character-hint worksheet-character-count" + (inputError ? " worksheet-input-error" : "")} />
      <p id="worksheet-character-hint">Type, paste, or add from search. Repeats stay in order.</p>
      {inputError && <p className="worksheet-error" id="worksheet-input-error" role="alert">{inputError}</p>}
    </div>
    <div className="worksheet-field worksheet-finder">
      <label htmlFor="worksheet-find">Find characters</label>
      <input id="worksheet-find" type="search" value={query} autoComplete="off" spellCheck={false} maxLength={worksheetSearchLimit}
        placeholder="Hanzi, pinyin, or English"
        onChange={event => { setQuery(event.target.value); setAnnouncement(""); }}
        onKeyDown={event => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            resultFirst.current?.focus();
          }
        }} />
      {!term && count <= worksheetCharacterLimit - 3 &&
        <button type="button" className="character-lab-text-button worksheet-example" onClick={() => add("一二三")}>
          Add example <span lang="zh">一二三</span>
        </button>}
      {term && !visible && <>
        <p role="status">Finding characters…</p>
        <div className="worksheet-search-pending" aria-hidden="true"><span /><span /></div>
      </>}
      {visible?.status === "error" && <div>
        <p role="status">Couldn’t search right now.</p>
        <button type="button" className="character-lab-text-button" onClick={() => { setResponse(null); setRetry(n=>n+1); }}>Retry search</button>
      </div>}
      {visible?.status === "ready" && <>
        <p role="status">{visible.rows.length ? `${visible.rows.length} ${visible.rows.length===1 ? "match" : "matches"} shown` : "No matches. Try a pinyin syllable or an English meaning."}</p>
        {visible.rows.length > 0 && <ul className="worksheet-search-results" aria-label="Matching characters">
          {visible.rows.map((row,index) => <li key={row.hanzi}>
            <button type="button" ref={index===0 ? resultFirst : undefined} aria-disabled={maxed || undefined}
              aria-label={`Add ${row.hanzi}, ${row.pinyin}, ${row.meaning}${row.traditional ? ", traditional" : ""}`}
              onClick={() => add(row.hanzi)}>
              <span className="worksheet-result-hanzi" lang={row.traditional ? "zh-Hant" : "zh-Hans"}>{row.hanzi}</span>
              <span className="worksheet-result-reading">
                <strong lang="zh-Latn-pinyin">{row.pinyin}</strong>
                <span>{row.meaning}{row.traditional && " · Traditional"}</span>
              </span>
              <Plus size={17} aria-hidden="true" />
            </button>
          </li>)}
        </ul>}
      </>}
      {maxed && <p>All {worksheetCharacterLimit} spots are filled. Remove a character to add another.</p>}
      <p className="worksheet-picker-feedback" role="status">{announcement}</p>
    </div>
  </div>;
}
