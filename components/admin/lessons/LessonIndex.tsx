"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { LessonEditorSummary } from "@/lib/course-lesson-editor-contract";
import { SelectField } from "@/components/ui/SelectField";
import { editorUrl, errorText, lessonIndex } from "./lesson-api";
import { trackName, tracks } from "./lesson-form";

const pageSize = 20;
const stateText = (item: LessonEditorSummary) => item.hasDraft ? item.hasLive ? "Live + draft" : "Draft only" : item.hasLive ? "Live" : "Not published";

export function LessonIndex() {
  const [rows, setRows] = useState<LessonEditorSummary[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [track, setTrack] = useState("");
  const [state, setState] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    setError("");
    lessonIndex(abort.signal).then(data => { if (!abort.signal.aborted) setRows(data.lessons); })
      .catch(e => { if (!abort.signal.aborted) setError(errorText(e)); });
    return () => abort.abort();
  }, [attempt]);
  const needle = query.trim().toLocaleLowerCase();
  const ordered = (rows ?? []).filter(item => (!track || item.trackId === track)
    && (!state || (state === "draft" ? item.hasDraft : state === "live" ? item.hasLive : !item.hasLive))
    && (!needle || `${item.title} ${item.slug} ${trackName(item.trackId)}`.toLocaleLowerCase().includes(needle)))
    .sort((a, b) => tracks.indexOf(a.trackId as typeof tracks[number]) - tracks.indexOf(b.trackId as typeof tracks[number])
      || a.lessonNumber - b.lessonNumber || a.title.localeCompare(b.title));
  const pages = Math.max(1, Math.ceil(ordered.length / pageSize));
  const current = Math.min(page, pages - 1);
  return <>
    <header className="la-page-head la-catalogue-head"><div><p className="la-kicker">Mandario · Course authoring</p><h1>Course lessons</h1>
      <p>Write privately, preview each activity, and publish when it’s ready for learners.</p></div>
      <Link className="la-btn la-primary" href={track ? `/admin/lessons/new?track=${encodeURIComponent(track)}` : "/admin/lessons/new"} prefetch={false}>New lesson</Link>
    </header>
    <div className="la-panel">
      <div className="la-filterbar">
        <SelectField name="track" label="Course" value={track} options={[{ value: "", label: "All courses" }, ...tracks.map(id => ({ value: id, label: trackName(id) }))]} onValueChange={v => { setTrack(v); setPage(0); }} />
        <SelectField name="status" label="Status" value={state} options={[{ value: "", label: "All statuses" }, { value: "draft", label: "Has a draft" }, { value: "live", label: "Live for learners" }, { value: "unpublished", label: "Not live" }]} onValueChange={v => { setState(v); setPage(0); }} />
        <label className="la-field">Search lessons<input type="search" value={query} placeholder="Title or lesson slug" onChange={e => { setQuery(e.target.value); setPage(0); }} /></label>
      </div>
      {error ? <div className="la-alert" role="alert"><p>{error}</p><button className="la-btn" onClick={() => setAttempt(n => n + 1)}>Retry loading lessons</button></div>
        : rows === null ? <p className="la-muted" role="status">Loading course lessons…</p>
        : <>
          <p className="la-result-count" role="status">{ordered.length} {ordered.length === 1 ? "lesson" : "lessons"}{ordered.length !== rows.length ? ` of ${rows.length}` : ""}</p>
          {ordered.length ? <ul className="la-lesson-list">
            {ordered.slice(current * pageSize, (current + 1) * pageSize).map(item => <li key={item.slug}>
              <div><span className="la-small">{trackName(item.trackId)} · Unit {item.unitNumber} · Lesson {item.lessonNumber}</span>
                <Link href={editorUrl(item.slug)} className="la-list-title" prefetch={false}>{item.title || item.slug}</Link><small>{item.slug}</small></div>
              <span className={`la-badge ${item.hasDraft ? "la-badge-draft" : item.hasLive ? "" : "la-badge-neutral"}`}>{stateText(item)}</span>
            </li>)}
          </ul> : <p className="la-empty">No lessons match these filters. Try another title, course, or status.</p>}
          {pages > 1 && <nav className="la-actions" aria-label="Lesson catalogue pages">
            <button className="la-btn" disabled={!current} onClick={() => setPage(current - 1)}>Previous</button>
            <span>Page {current + 1} of {pages}</span><button className="la-btn" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next</button>
          </nav>}
        </>}
    </div>
  </>;
}
