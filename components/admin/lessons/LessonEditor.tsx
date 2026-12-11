"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LessonEditorDetail, LessonEditorHistoryEntry } from "@/lib/course-lesson-editor-contract";
import { editorUrl, errorText, LessonApiError, lessonDetail, previewUrl, writeLesson } from "./lesson-api";
import { formToLesson, lessonToForm, sections, trackName, type LessonForm, type SectionKey } from "./lesson-form";
import { LessonBasics, LessonContent } from "./LessonFormFields";
import { editorDraftKey, readEditorDraft, writeEditorDraft, shouldGuardEditorLink } from "./lesson-recovery";
import { LessonPreview } from "./LessonPreview";

const tabs = ["Basics", "Content", "Preview", "History"] as const;
type Tab = typeof tabs[number];
type Confirmation = { action: "publish" | "restore" | "withdraw"; version: number } | { action: "discard" } | null;
const versionName = (n: number) => n === 0 ? "Original course content" : `Revision ${n}`;
const historyKind: Record<LessonEditorHistoryEntry["kind"], string> = { baseline: "Original", draft: "Draft saved", publish: "Published", restore: "Restored as draft", withdraw:"Withdrawn" };
const stamp = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.valueOf()) ? "" : d.toLocaleString(); };

export function LessonEditor({ account, slug, initialTrack = "hsk-1" }: { account:string; slug?: string; initialTrack?: string }) {
  const router = useRouter();
  const initial = useMemo(() => ({ ...lessonToForm(), trackId: initialTrack }), [initialTrack]);
  const [form, setForm] = useState<LessonForm>(initial);
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial));
  const [record, setRecord] = useState<LessonEditorDetail | null>(null);
  const key = editorDraftKey(account,slug,initialTrack);
  const authoredVersion = useRef(0);
  const [recoveryBlocked,setRecoveryBlocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [tab, setTab] = useState<Tab>("Basics");
  const [section, setSection] = useState<SectionKey>("steps");
  const [busy, setBusy] = useState(false);
  const writing = useRef(false);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");
  const [issues, setIssues] = useState<string[]>([]);
  const [conflict, setConflict] = useState(false);
  const [latest, setLatest] = useState<LessonEditorDetail | null>(null);
  const [confirm, setConfirm] = useState<Confirmation>(null);
  const [focus, setFocus] = useState("");
  const confirmHeading = useRef<HTMLHeadingElement>(null);
  const dirty = JSON.stringify(form) !== baseline;
  const checked = useMemo(() => formToLesson(form), [form]);
  const savedSlug = record?.slug ?? slug;
  const expected = record?.latestVersion ?? 0;
  const locked = !!record?.placementLocked;
  const isLiveRevision = record?.publishedVersion != null && record.publishedVersion === expected;
  const publishReady = !!record?.lesson && expected > 0 && !isLiveRevision && !dirty && !conflict && !busy;

  function changeForm(next:LessonForm) {
    setMessage(""); setConfirm(null); setForm(next);
    try {
      writeEditorDraft(window.sessionStorage,key,JSON.stringify(next)===baseline?null:{form:next,baseVersion:authoredVersion.current});
      setRecoveryBlocked(false);
    } catch { setRecoveryBlocked(true); }
  }
  function accept(data: LessonEditorDetail) {
    // A successful save or an explicit discard can clear this tab’s recovery copy.
    try { writeEditorDraft(window.sessionStorage,key,null); } catch { /* Ignore cleanup failure. */ }
    authoredVersion.current = data.latestVersion;
    setRecoveryBlocked(false);
    const next = lessonToForm(data.lesson);
    setRecord(data); setForm(next); setBaseline(JSON.stringify(next)); setLatest(null); setConflict(false);
    setFailure(""); setIssues([]); setConfirm(null);
  }
  useEffect(() => {
    const abort = new AbortController();
    setLoading(true); setLoadError("");
    const hydrate = (data:LessonEditorDetail|null) => {
      if (abort.signal.aborted) return;
      const next = data?.lesson ? lessonToForm(data.lesson) : initial;
      const base = JSON.stringify(next), version=data?.latestVersion ?? 0;
      setRecord(data); setBaseline(base); setForm(next); setConflict(false); setLatest(null);
      setMessage(""); setFailure(""); setIssues([]); setConfirm(null); setRecoveryBlocked(false);
      authoredVersion.current=version;
      try {
        const draft=readEditorDraft(window.sessionStorage,key);
        if (draft && JSON.stringify(draft.form)!==base) {
          setForm(draft.form); authoredVersion.current=draft.baseVersion;
          setConflict(draft.baseVersion!==version);
          setMessage("Recovered your unsaved edits in this tab.");
        }
      } catch { setRecoveryBlocked(true); }
      setLoading(false);
    };
    if (slug) lessonDetail(slug, undefined, abort.signal).then(hydrate)
      .catch(e => { if (!abort.signal.aborted) { setLoadError(errorText(e)); setLoading(false); } });
    else hydrate(null);
    return () => abort.abort();
  }, [attempt, slug, key, initial]);
  useEffect(() => {
    if (!dirty) return;
    const guard = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    const guardLink = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.hasAttribute("download") || !shouldGuardEditorLink(window.location.href,link.href,link.target)) return;
      const prompt = recoveryBlocked ? "Leave without saving? This browser could not keep your edits." : "Leave the editor? Your unsaved edits will still be here when you return to this tab.";
      if (!window.confirm(prompt)) { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener("beforeunload", guard);
    document.addEventListener("click",guardLink,true);
    return () => { window.removeEventListener("beforeunload",guard); document.removeEventListener("click",guardLink,true); };
  }, [dirty,recoveryBlocked]);
  useEffect(() => { if (confirm) confirmHeading.current?.focus(); }, [confirm]);
  useEffect(() => { if (focus) { document.getElementById(focus)?.focus(); setFocus(""); } }, [focus]);
  function jump(issue: string) {
    const sectionKey = sections.find(([key]) => new RegExp(`(?:^|[. ])${key}(?:$|[:. (\\[])`).test(issue))?.[0];
    if (sectionKey) { setSection(sectionKey); setTab("Content"); setFocus(`la-section-${sectionKey}`); }
    else {
      const key = ["slug", "trackId", "number", "unitNumber", "title", "chinese", "pinyin", "subtitle", "minutes", "color", "goals"].find(k => issue.includes(k));
      setTab("Basics"); setFocus(`la-${key ?? "title"}`);
    }
  }
  function handleFailure(error: unknown) {
    setFailure(errorText(error)); setMessage(""); setConfirm(null);
    setIssues(error instanceof LessonApiError ? error.issues : []);
    if (error instanceof LessonApiError && error.status === 409) setConflict(true);
  }
  async function submit(action: "save" | "publish" | "restore" | "withdraw", version = expected) {
    if (writing.current || conflict) return;
    if (action !== "save" && dirty) return;
    setFailure(""); setIssues([]); setMessage("");
    if (action === "save" && checked.errors.length) { setFailure("This draft could not be saved. Check the fields below."); setIssues(checked.errors); return; }
    const target = savedSlug || form.slug.trim();
    writing.current = true; setBusy(true);
    try {
      if (action === "save" && !savedSlug) {
        const existing = await lessonDetail(target);
        if (existing.lesson || existing.latestVersion || existing.hasLive) {
          setFailure("A lesson already uses this URL. Choose a different slug to create a new lesson."); setIssues(["slug: this URL is already in use."]); return;
        }
      }
      const data = await writeLesson(action === "save"
        ? { action, slug: target, expectedVersion: expected, lesson: checked.lesson }
        : { action, slug: target, expectedVersion: expected, version }, account);
      accept(data);
      setMessage(action === "save" ? `Draft saved.`
        : action === "publish" ? `Published for learners.`
          : action === "withdraw" ? "Lesson withdrawn. Learner progress and revision history are preserved." : `Restored as a draft. The live lesson is unchanged.`);
      if (!slug && action === "save") router.replace(editorUrl(target), { scroll: false });
    } catch (error) { handleFailure(error); }
    finally { writing.current = false; setBusy(false); }
  }
  async function compareLatest() {
    if (writing.current) return;
    writing.current = true; setBusy(true);
    try { setLatest(await lessonDetail(savedSlug || form.slug.trim())); }
    catch (e) { setFailure(errorText(e)); }
    finally { writing.current = false; setBusy(false); }
  }
  if (loading) return <p className="la-panel" role="status">Loading lesson editor…</p>;
  if (loadError) return <div className="la-alert" role="alert"><p>{loadError}</p><button className="la-btn" onClick={() => setAttempt(n => n + 1)}>Retry loading lesson</button></div>;
  if (slug && !record?.lesson) return <div className="la-panel"><h1>Lesson not found</h1><p>No course lesson or draft uses this slug.</p><Link className="la-back" href="/admin/lessons" prefetch={false}>Back to course lessons</Link></div>;

  return <>
    <Link className="la-back" href="/admin/lessons" prefetch={false}>← Course lessons</Link>
    <header className="la-page-head"><div><p className="la-kicker">Mandario · Lesson editor</p>
      <h1>{form.title || (savedSlug ? "Edit lesson" : "New lesson")}</h1>
      <p>{trackName(form.trackId)}{form.number ? ` · Lesson ${form.number}` : ""}{savedSlug ? ` · ${savedSlug}` : ""}</p></div>
      <div className="la-state"><span className={record?.hasLive ? "la-badge" : "la-badge la-badge-neutral"}>{record?.hasLive ? record.publishedVersion == null ? "Live: original" : `Live: revision ${record.publishedVersion}` : "Not live"}</span>
        <span className="la-badge la-badge-draft">{dirty ? "Unsaved edits" : expected > 0 ? `Saved: revision ${expected}` : locked ? "Original content" : "New worksheet"}</span></div>
    </header>
    <div className="la-editor-top">
      <nav className="la-tabs" aria-label="Lesson editor sections">{tabs.map(t => <button type="button" key={t} aria-pressed={tab === t}
        onClick={() => { setTab(t); setConfirm(null); }}>{t === "Preview" ? "Private preview" : t}</button>)}</nav>
      {savedSlug && <Link className="la-link" href={previewUrl(savedSlug, expected || undefined)} target="_blank" rel="noreferrer" prefetch={false}>Open saved preview ↗</Link>}
    </div>

    {recoveryBlocked && dirty && <p className="la-alert" role="alert">This browser could not keep a recovery copy. Save your draft before leaving.</p>}
    {message && <p className="la-success" role="status">{message}</p>}
    {failure && <section className="la-alert" role="alert"><strong>{failure}</strong>
      {issues.length > 0 && <ul>{issues.map((item, i) => <li key={i}><button className="la-issue-link" onClick={() => jump(item)}>{item}</button></li>)}</ul>}
    </section>}
    {conflict && <section className="la-conflict" aria-label="Resolve edit conflict"><h2>Your edits are still here</h2><p>Another change was saved first. Compare the latest version, copy any local changes you want to keep, then load the newer version before editing again.</p>
      <button type="button" disabled={busy} className="la-btn" onClick={compareLatest}>Compare with latest saved version</button>
      {latest && <><div className="la-compare"><label className="la-field">Your unsaved worksheet<textarea className="la-json" rows={8} readOnly value={checked.errors.length ? JSON.stringify(form, null, 2) : JSON.stringify(checked.lesson, null, 2)} /></label>
        <label className="la-field">Latest saved version ({latest.latestVersion})<textarea className="la-json" rows={8} readOnly value={JSON.stringify(latest.lesson, null, 2)} /></label></div>
        <button className="la-btn" onClick={() => setConfirm({ action: "discard" })}>Load latest and discard local edits…</button></>}
    </section>}

    {confirm && <section className="la-confirm" aria-labelledby="la-confirm-title">
      <h2 id="la-confirm-title" tabIndex={-1} ref={confirmHeading}>{confirm.action === "publish" ? "Publish this saved revision?" : confirm.action === "restore" ? "Restore this version as a draft?" : confirm.action === "withdraw" ? "Withdraw this lesson from learners?" : "Discard local edits?"}</h2>
      <p>{confirm.action === "publish" ? `Revision ${confirm.version} of “${form.title}” will become the lesson learners see. Previous revisions stay in history.`
        : confirm.action === "restore" ? `${versionName(confirm.version)} will be copied into a new draft. Learners will not see it unless you publish it separately.`
          : confirm.action === "withdraw" ? "Learners will no longer see this lesson. Their progress, your draft and the revision history will be kept. You can publish again later."
          : "Your current worksheet will be replaced by the latest saved lesson. Copy anything you want to keep first."}</p>
      <div className="la-actions"><button type="button" className="la-btn" disabled={busy} onClick={() => setConfirm(null)}>Cancel</button>
        <button type="button" className="la-btn la-publish" disabled={busy} onClick={() => {
          if (confirm.action === "discard") { if (latest) { accept(latest); setMessage("Latest revision loaded. Reapply the changes you want to keep."); } }
          else void submit(confirm.action, confirm.version);
        }}>{confirm.action === "publish" ? `Publish revision ${confirm.version}` : confirm.action === "restore" ? "Confirm restore as draft" : confirm.action === "withdraw" ? "Confirm withdrawal" : "Discard and load latest"}</button></div>
    </section>}

    {tab === "Basics" && <fieldset className="la-panel la-fieldset" disabled={busy}><LessonBasics form={form} locked={locked} slugLocked={!!record?.lesson}
      set={(field, v) => changeForm({ ...form, [field]: v })} /></fieldset>}
    {tab === "Content" && <fieldset className="la-panel la-fieldset" disabled={busy}><LessonContent form={form} section={section} onSection={setSection}
      onContent={v => changeForm({ ...form, content: { ...form.content, [section]: v } })} /></fieldset>}
    {tab === "Preview" && (checked.errors.length ? <div className="la-panel"><h2>Preview needs a few fixes</h2><ul className="la-bullets">{checked.errors.map((item, i) =>
      <li key={i}><button className="la-issue-link" onClick={() => jump(item)}>{item}</button></li>)}</ul></div> : <LessonPreview lesson={checked.lesson} />)}
    {tab === "History" && <section className="la-panel"><p className="la-kicker">Revision log</p><h2>Saved versions</h2>
      <p className="la-muted">View a version privately or restore it as a new draft. Restoring never publishes.</p>
      {record?.history.length ? <ol className="la-history">{record.history.map(v => <li key={v.version}><div>
        <strong>{versionName(v.version)}</strong> <span>{historyKind[v.kind]}{v.sourceVersion != null ? ` · from ${versionName(v.sourceVersion).toLowerCase()}` : ""}</span>
        {record.publishedVersion === v.version && <span className="la-badge">Live</span>}<small><time dateTime={v.createdAt}>{stamp(v.createdAt)}</time></small>
      </div><div className="la-actions"><Link className="la-link" href={previewUrl(record.slug, v.version)} target="_blank" rel="noreferrer" prefetch={false}>Preview</Link>
        {v.version !== expected && <button className="la-btn" disabled={dirty || busy || conflict} onClick={() => setConfirm({ action: "restore", version: v.version })}>Restore as draft…</button>}</div></li>)}</ol>
      : <p className="la-empty">No saved revisions yet. Save a draft to begin this lesson’s history.</p>}
    </section>}

    <footer className="la-savebar"><div><strong>{busy ? "Working…" : dirty ? "Unsaved changes" : "Draft workspace"}</strong>
      {(conflict || dirty) && <small>{conflict ? "Resolve the version conflict before saving." : "Save your changes before publishing."}</small>}</div>
      <div className="la-actions"><button className="la-btn la-primary" type="button" disabled={busy || conflict || (!dirty && expected > 0)}
        onClick={() => { setConfirm(null); void submit("save"); }}>Save draft</button>
        {record?.canWithdraw && record.publishedVersion != null && <button type="button" className="la-btn" disabled={dirty || busy || conflict} onClick={()=>setConfirm({action:"withdraw",version:record.publishedVersion!})}>Withdraw…</button>}
        <button type="button" className="la-btn" disabled={!publishReady} onClick={() => setConfirm({ action: "publish", version: expected })}>Publish…</button></div>
    </footer>
  </>;
}
