"use client";
import { useEffect, useId, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { SelectField } from "@/components/ui/SelectField";
import { WebScreenSkeleton } from "@/components/ui/WebScreenSkeleton";
import { NoteReader } from "./NoteReader";
import { StudyBook } from "./StudyBook";
import { revisionBookHref } from "@/lib/revision-navigation";

import { readStudyNoteDraft, studyNoteDraftConflicts, studyNoteDraftKey, type StudyNote as Note } from "@/lib/study-note-draft";

function notesPageHref(page: number, lesson: string) {
  const query = new URLSearchParams();
  if (lesson) query.set("lesson", lesson);
  if (page > 1) query.set("page", String(page));
  return `/profile/notes${query.size ? `?${query}` : ""}`;
}

type NotebookProps = {
  userId: string | null; notes: Note[]; lessons: { value: string; label: string }[]; initialLesson: string; enabled: boolean; page: number; pageCount: number; totalNotes: number; detail?: boolean;
};
type AccountState = "ready" | "loading" | "changed";
type PendingWrite = { method: "POST" | "PATCH" | "DELETE"; data: object };

export function StudyNotes(props: NotebookProps) {
  // Preview pages without Clerk have no account or private notebook content.
  return props.userId ? <AccountNotebook key={props.userId} {...props} /> : <Notebook {...props} accountState="ready" />;
}
function AccountNotebook(props: NotebookProps) {
  const { isLoaded, userId } = useAuth();
  return <Notebook {...props} accountState={!isLoaded ? "loading" : userId === props.userId ? "ready" : "changed"} />;
}
function Notebook({ notes, lessons, initialLesson, enabled, page, pageCount, totalNotes, detail = false, userId, accountState }: NotebookProps & { accountState: AccountState }) {
  const router = useRouter();
  const editorId = useId();
  const readerId = useId();
  const [editorOpen, setEditorOpen] = useState(notes.length === 0);
  const [notesOpen, setNotesOpen] = useState(true);
  function turnPage(number: number) {
    setConfirmDelete(null);
    router.push(notesPageHref(number, initialLesson), { scroll: false });
  }
  const [editing, setEditing] = useState<Note | null>(null);
  const [id, setId] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [lesson, setLesson] = useState(initialLesson);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [saveConflict, setSaveConflict] = useState(false);
  const [blockedWrite, setBlockedWrite] = useState<PendingWrite | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const latest = detail ? notes[0] ?? null : null;
  const noteId = latest?.id ?? null;
  const staleRevision = studyNoteDraftConflicts(editing, latest);
  const conflicts = !!editing && (saveConflict || staleRevision);
  const draftKey = studyNoteDraftKey(userId, noteId, initialLesson);
  const [draftReady, setDraftReady] = useState(false);
  const [draftStorageError, setDraftStorageError] = useState(false);
  useEffect(() => {
    if (accountState !== "ready" || draftReady) return;
    try {
      const draft = draftKey ? readStudyNoteDraft(sessionStorage.getItem(draftKey), noteId) : null;
      if (draft) {
        setId(draft.id); setTitle(draft.title); setContent(draft.content);
        setLesson(draft.lesson); setEditing(draft.editing); setEditorOpen(true);
        setMessage("Your unsaved draft has been restored.");
      }
    } catch { setDraftStorageError(true); }
    setDraftReady(true);
  }, [accountState, draftReady, draftKey, noteId]);
  const dirty = editing ? title !== editing.title || content !== editing.content || lesson !== (editing.lessonSlug ?? "") : Boolean(title || content);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    if (!draftReady || !draftKey) return;
    try {
      if (dirty) sessionStorage.setItem(draftKey, JSON.stringify({ id, title, content, lesson, editing }));
      else sessionStorage.removeItem(draftKey);
      setDraftStorageError(false);
    } catch { setDraftStorageError(true); }
  }, [draftReady, draftKey, dirty, id, title, content, lesson, editing]);
  function reset() {
    try { if (draftKey) sessionStorage.removeItem(draftKey); } catch { setDraftStorageError(true); } setEditing(null); setId(""); setTitle(""); setContent(""); setLesson(initialLesson); setSaveConflict(false); }
  async function write(method: PendingWrite["method"], data: object) {
    if (!userId || accountState !== "ready") return;
    setBusy(true); setMessage(""); setError(false);
    try {
      const response = await fetch("/api/study-notes", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accountId: userId, note: data }) });
      const result = await response.json();
      if (!response.ok) {
        if (result.code === "ACCOUNT_CHANGED" || response.status === 401) {
          setBlockedWrite({ method, data });
        } else if (response.status === 409 || result.code === "NOTE_INVALID") {
          // Only the bound owner can receive a note validation or revision error.
          setBlockedWrite(null);
          if (response.status === 409 && method === "PATCH") setSaveConflict(true);
        }
        throw new Error(result.error ?? "Please try again.");
      }
      setBlockedWrite(null);
      if (method !== "DELETE" || editing?.id === (data as Note).id) reset();
      setConfirmDelete(null); setMessage(method === "DELETE" ? "Note deleted." : "Note saved.");
      if (method === "DELETE" && detail) { router.push("/profile/notes"); return; }
      if (method !== "DELETE") { setEditorOpen(false); setNotesOpen(true); if (page !== 1) turnPage(1); }
      router.refresh();
    } catch (error) { setError(true); setMessage((error as Error).message); }
    finally { setBusy(false); }
  }
  // Keep the original editor mounted so even an in-memory draft survives a
  // session change. Do not render private titles, saved notes or text meanwhile.
  if (accountState === "loading") return <WebScreenSkeleton variant={detail ? "reader" : "list"} className="mt-6" label="Opening notebook" />;
  if (accountState === "changed" || blockedWrite) return <section className="mt-6" role="alert">
    <p>Your account changed. Switch back to the account you opened this notebook with.</p>
    {draftStorageError && <p>Keep this tab open to preserve your draft.</p>}
    {blockedWrite && accountState === "ready" && <button type="button" disabled={busy} className="min-h-11 font-semibold underline"
      onClick={() => void write(blockedWrite.method, blockedWrite.data)}>
      {blockedWrite.method === "DELETE" ? "Retry delete" : "Retry save"}
    </button>}
  </section>;
  return <>
    {detail && latest && <header className="mt-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
      <h1 className="min-w-0 break-words text-4xl font-black tracking-tight sm:text-5xl">{latest.title}</h1>
      {latest.lessonSlug && <Link href={revisionBookHref(latest.lessonSlug, `/profile/notes/${latest.id}`)} className="inline-flex min-h-11 items-center text-sm font-bold text-emerald-950 underline">Open lesson revision →</Link>}
    </header>}
    <div className="mt-6 flex flex-wrap items-center gap-3">
      <button type="button" disabled={busy} aria-expanded={editorOpen} aria-controls={editorId} onClick={() => { if (detail && notes[0] && !editing && !editorOpen) { const note = notes[0]; setEditing(note); setTitle(note.title); setContent(note.content); setLesson(note.lessonSlug ?? ""); } setEditorOpen(open => !open); }} className="min-h-11 rounded-xl bg-emerald-950 px-5 font-bold text-white disabled:opacity-50">{editorOpen ? "Hide note editor" : editing ? "Reveal note editor" : dirty ? "Continue draft" : detail ? "Edit note" : "Write a note"}</button>
      {!detail && <button type="button" aria-expanded={notesOpen} aria-controls={readerId} onClick={() => setNotesOpen(open => !open)} className="min-h-11 rounded-xl border border-[#cdbfa9] bg-[#fffaf0] px-5 font-bold text-emerald-950">{notesOpen ? "Hide saved notes" : "Reveal saved notes"}</button>}
      {detail && notes[0] && <>
          {confirmDelete === notes[0].id ? <><span>Delete this note permanently?</span><button disabled={busy} className="min-h-11 font-bold text-red-800 underline" onClick={() => void write("DELETE", { id: notes[0].id, revision: notes[0].revision })}>Delete note</button><button disabled={busy} className="min-h-11 underline" onClick={() => setConfirmDelete(null)}>Keep note</button></> : <button disabled={busy} className="min-h-11 text-red-800 underline" onClick={() => setConfirmDelete(notes[0].id)}>Delete</button>}
      </>}
      {dirty && !editorOpen && <span className="text-sm text-zinc-600">Your unsaved draft is kept while hidden.</span>}
    </div>
    {draftStorageError && <p role="alert">Draft recovery is unavailable in this browser. Save your note before leaving this page.</p>}
    {message && <p className="mt-4" role={error ? "alert" : "status"}>{message}</p>}
    <div id={editorId} hidden={!editorOpen}>
    <StudyBook>
      <h2 className="text-2xl font-bold">{editing ? "Edit your note" : "A new page in your notebook"}</h2>
      <form className="mt-5 space-y-4" onSubmit={event => {
        event.preventDefault();
        const asCopy = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "copy";
        if (conflicts && !asCopy) return;
        const targetId = asCopy ? (id && id !== editing?.id ? id : crypto.randomUUID()) : editing?.id || id || crypto.randomUUID();
        setId(targetId);
        void write(editing && !asCopy ? "PATCH" : "POST", { id: targetId, title, content, lessonSlug: lesson, revision: editing?.revision });
      }}>
        <fieldset disabled={!enabled || busy || !draftReady} className="space-y-4 disabled:opacity-60">
          <label className="block text-sm font-semibold">Title<input required maxLength={120} value={title} onChange={e => setTitle(e.target.value)} className="mt-2 block min-h-11 w-full rounded-lg border border-[#cdbfa9] bg-white/70 px-3 font-normal" /></label>
          <SelectField label="Related lesson (optional)" name="lesson" value={lesson} onValueChange={setLesson} options={[{ value: "", label: "General study note" }, ...lessons]} />
          <label className="block text-sm font-semibold">Your note<textarea required maxLength={10000} rows={5} value={content} onChange={e => setContent(e.target.value)} placeholder="A useful pattern, a word to remember, or a question for next time…" className="mt-2 block w-full rounded-lg border border-[#cdbfa9] bg-white/70 p-3 font-normal leading-7" /></label>
          {conflicts && <div role="alert" className="space-y-2 rounded-xl border border-amber-600/50 bg-amber-50 p-4 text-sm text-amber-950">
            <p>Your draft and the saved note have different versions. Your text is still here.</p>
            {latest && staleRevision && <details>
              <summary className="cursor-pointer font-semibold">View latest saved version</summary>
              <p className="mt-2 font-bold">{latest.title}</p>
              <p className="whitespace-pre-wrap break-words">{latest.content}</p>
            </details>}
            {latest && staleRevision
              ? <button type="button" className="min-h-11 font-semibold underline" onClick={() => {
                setEditing(latest); setId(""); setSaveConflict(false); setError(false);
                setMessage("Draft ready to edit against the latest saved version. Your changes haven’t been saved yet.");
              }}>Edit draft against latest version</button>
              : <button type="button" className="min-h-11 font-semibold underline" onClick={() => router.refresh()}>Check for the latest version</button>}
          </div>}
          <div className="flex flex-wrap gap-3"><button className="min-h-11 rounded-lg bg-emerald-950 px-5 font-bold text-white" type="submit" value={conflicts ? "copy" : "save"}>{busy ? "Saving…" : conflicts ? "Save draft as a new note" : "Save note"}</button>
            {(dirty || editing) && <button type="button" onClick={reset} className="min-h-11 px-4 underline">Discard draft</button>}</div>
        </fieldset>
      </form>
    </StudyBook>
    </div>
    <section id={readerId} hidden={!notesOpen} aria-labelledby="saved-notes" className="mt-8"><h2 hidden={detail} id="saved-notes" className="text-2xl font-bold">Saved notes <span className="text-base font-normal text-zinc-500">({totalNotes})</span></h2>
      {!notes.length && <p className="mt-3 text-zinc-600">Your saved notes will appear here. Start with something you want to remember from today’s lesson.</p>}
      {notes.map(note => detail ? <NoteReader key={note.id} noteId={note.id} content={note.content} title={note.title} /> : <StudyBook key={note.id}><article>
        <h3 className="break-words text-xl font-bold"><Link href={`/profile/notes/${note.id}`} className="underline decoration-emerald-900/30 underline-offset-4">{note.title}</Link></h3>
        {note.lessonSlug && <Link className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-emerald-900 underline" href={revisionBookHref(note.lessonSlug, notesPageHref(page, initialLesson))}>Open lesson revision →</Link>}
        <div className="mt-4 line-clamp-3 break-words leading-7 [overflow-wrap:anywhere]">{note.content.slice(0, 300)}</div>
        <Link href={`/profile/notes/${note.id}`} className="mt-5 inline-flex min-h-11 items-center font-bold text-emerald-950 underline">Open note →</Link>
      </article></StudyBook>)}
        {!detail && notes.length > 0 && <nav aria-label="Saved note pages" className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#d9ccb5] pt-5">
          <button type="button" disabled={busy || page <= 1} onClick={() => turnPage(page - 1)} className="min-h-11 rounded-lg border border-[#cdbfa9] px-4 font-semibold disabled:opacity-40">← Previous</button>
          <span role="status" aria-live="polite" className="text-sm font-semibold text-zinc-600">Page {page} of {pageCount}</span>
          <button type="button" disabled={busy || page >= pageCount} onClick={() => turnPage(page + 1)} className="min-h-11 rounded-lg border border-[#cdbfa9] px-4 font-semibold disabled:opacity-40">Next →</button>
        </nav>}
    </section>
  </>;
}
