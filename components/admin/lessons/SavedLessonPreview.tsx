"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { LessonEditorDetail } from "@/lib/course-lesson-editor-contract";
import { editorUrl, errorText, lessonDetail } from "./lesson-api";
import { LessonPreview } from "./LessonPreview";

export function SavedLessonPreview({ slug, version }: { slug: string; version?: number }) {
  const [data, setData] = useState<LessonEditorDetail | null>(null);
  const [failure, setFailure] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    setFailure(""); setData(null);
    lessonDetail(slug, version, abort.signal).then(value => { if (!abort.signal.aborted) setData(value); })
      .catch(e => { if (!abort.signal.aborted) setFailure(errorText(e)); });
    return () => abort.abort();
  }, [attempt, slug, version]);
  return <><Link className="la-back" href={editorUrl(slug)} prefetch={false}>← Back to lesson editor</Link>
    <header className="la-page-head"><div><p className="la-kicker">Mandario · Admin only</p><h1>Lesson preview</h1>
      {data?.lesson && <p>{data.selectedVersion === 0 ? "Original course content" : `Saved revision ${data.selectedVersion}`}. This view does not publish changes.</p>}</div></header>
    {failure ? <div className="la-alert" role="alert"><p>{failure}</p><button className="la-btn" onClick={() => setAttempt(v => v + 1)}>Retry</button></div>
      : !data ? <p role="status">Loading saved preview…</p>
      : data.lesson ? <LessonPreview lesson={{ ...data.lesson }} /> : <p className="la-empty">There’s no saved lesson at this address.</p>}
  </>;
}
