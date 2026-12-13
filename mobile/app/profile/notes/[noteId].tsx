import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { randomUUID } from "expo-crypto";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/api/client";
import type { MobileStudyNotesResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { withLearningAccess } from "@/auth/withLearningAccess";
import { StudioHeader } from "@/components/StudioHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { RevisionBookShell } from "@/features/learn/RevisionBookShell";
import { NoteLessonPicker } from "@/features/profile/NoteLessonPicker";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

type Note = MobileStudyNotesResponse["notes"][number];

async function readNote(noteId: string, token: string | null) {
  if (!token) throw Error("Sign in again to read this note.");
  const result = await apiFetch<MobileStudyNotesResponse>("/api/mobile/study-notes?noteId=" + encodeURIComponent(noteId), { token });
  if (!Array.isArray(result?.notes)) throw Error("Couldn’t confirm this note.");
  return result;
}

function SavedNoteReader({ note, owner }: { note: Note; owner: string }) {
  const pages = React.useMemo(() => {
    // Keep all text, split on punctuation when possible, never split a UTF-16
    // surrogate pair. The outer ScrollView lets large font sizes breathe.
    const chars = Array.from(note.content);
    const pages: { id: string; title: string; text: string }[] = [];
    for (let start = 0; start < chars.length;) {
      let end = Math.min(start + 300, chars.length);
      if (end < chars.length) {
        while (end > start + 200 && !/[\s。！？；，.?!]/.test(chars[end - 1])) end--;
        if (end === start + 200) end = start + 300;
      }
      const text = chars.slice(start, end).join("");
      pages.push({ id: String(start), title: "Page " + (pages.length + 1), text });
      start = end;
    }
    return pages;
  }, [note.content]);
  if (!pages.length) return null;
  return <RevisionBookShell title={note.title} label="Study note"
    bookmarkKey={"mandario:note-page:" + owner + ":" + note.id}
    pages={pages} renderPage={index => <Text selectable style={styles.reading}>{pages[index].text}</Text>} />;
}

function NoteScreen() {
  const { noteId } = useLocalSearchParams<{ noteId: string }>();
  const { getToken, userId } = useMandarioAuth();
  const notes = useQuery({
    queryKey: ["mobile-study-notes", "detail", noteId],
    enabled: Boolean(userId),
    queryFn: async () => readNote(noteId, await getToken()),
  });
  const note = notes.data?.notes.find(({ id }) => id === noteId);
  if (notes.data && userId) return <NoteEditor key={`${userId}:${noteId}`} noteId={noteId} note={note} owner={userId} />;
  return (
    <View style={styles.root}>
      <StudioHeader eyebrow="PERSONAL NOTEBOOK" title="Study Note" />
      {notes.isLoading ? <ScreenSkeleton variant="reader" label="Loading study note" style={styles.content} />
        : <Text style={styles.status}>{notes.isError ? "The note couldn’t load." : "This note is unavailable."}</Text>}
      {notes.isError && <Pressable accessibilityRole="button" onPress={() => void notes.refetch()}>
        <Text style={styles.status}>Try again</Text>
      </Pressable>}
    </View>
  );
}

function NoteEditor({ note: savedNote, owner, noteId }: { note?: Note; owner: string; noteId: string }) {
  const [lastNote] = useState(savedNote);
  const [draftLesson, setDraftLesson] = useState<string | null>(savedNote?.lessonSlug ?? null);
  const pending = React.useRef(Promise.resolve());
  const note = savedNote ?? lastNote ?? { id: noteId, title: "", content: "", revision: 0, lessonSlug: draftLesson };
  const router = useRouter();
  const { getToken } = useMandarioAuth();
  const queryClient = useQueryClient();
  const [revision, setRevision] = useState(note.revision);
  const [title, setTitle] = useState(note.title);
  const [content, setContent] = useState(note.content);
  const [loadingDraft, setLoadingDraft] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [conflict, setConflict] = useState<"unknown" | "removed">();
  const [copyId] = useState(() => randomUUID());
  const removed = !savedNote || conflict === "removed";
  const changed = !removed && note.revision !== revision;
  const key = `mandario:notes:${owner}:${note.id}`;

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(key).then((raw) => {
      if (!active || !raw) return;
      const draft = JSON.parse(raw);
      if (typeof draft?.title === "string" && typeof draft.content === "string" && Number.isInteger(draft.revision)) {
        if (typeof draft.lessonSlug === "string" || draft.lessonSlug === null) setDraftLesson(draft.lessonSlug);
        setTitle(draft.title);
        setContent(draft.content);
        setRevision(draft.revision);
        if (savedNote && draft.revision !== note.revision) setMessage("This note changed elsewhere. Your draft is still here.");
      }
    }).catch(() => {}).finally(() => { if (active) setLoadingDraft(false); });
    return () => { active = false; };
  }, [key]); // Restore once per note. Fresh server data must not overwrite typing.

  function edit(nextTitle: string, nextContent: string, nextRevision = revision, nextLesson = draftLesson) {
    setTitle(nextTitle);
    setContent(nextContent);
    setRevision(nextRevision);
    setDraftLesson(nextLesson);
    pending.current = pending.current.then(() => AsyncStorage.setItem(key, JSON.stringify({
      title: nextTitle, content: nextContent, revision: nextRevision, lessonSlug: nextLesson,
    }))).catch(() => {
      setMessage("Couldn’t store your draft on this device.");
    });
  }

  async function checkSaved() {
    setSaving(true);
    setConflict("unknown");
    try {
      const token = await getToken();
      if (!token) throw new Error();
      const latest = await readNote(note.id, token);
      const fresh = latest.notes.find(item => item.id === note.id);
      if (!fresh) {
        // Keep this editor mounted so a remote deletion cannot hide the local draft.
        setConflict("removed");
        setMessage("This note was removed elsewhere. You can save your draft as a copy.");
        return;
      }
      if (fresh.revision === revision) throw new Error();
      queryClient.setQueryData(["mobile-study-notes", "detail", note.id], latest);
      setConflict(undefined);
      setMessage("This note changed elsewhere. Compare the saved version with your draft.");
    } catch {
      setMessage("Couldn’t check the saved version. Your draft is still here.");
    } finally {
      setSaving(false);
    }
  }

  async function save(copy = false) {
    if (saving || (!copy && (removed || changed || conflict)) || !title.trim() || !content.trim()) return;
    setSaving(true);
    setMessage("");
    try {
      const token = await getToken();
      if (!token) throw new Error("Sign in to save this note.");
      const receipt = await apiFetch<{ saved: boolean }>("/api/study-notes", {
        method: copy ? "POST" : "PATCH", token,
        body: { accountId: owner, note: { ...(copy ? { id: copyId } : { id: note.id, revision }), title, content, lessonSlug: draftLesson } },
      });
      if (receipt?.saved !== true) throw new Error("Couldn’t confirm your save. Your draft is still here.");
      await pending.current;
      await AsyncStorage.removeItem(key).catch(() => {});
      if (copy) void queryClient.invalidateQueries({ queryKey: ["mobile-profile", owner] });
      await queryClient.invalidateQueries({ queryKey: ["mobile-study-notes"] });
      router.back();
    } catch (error) {
      if (!copy && error instanceof Error && "status" in error && error.status === 409) {
        await checkSaved();
      } else {
        setMessage(error instanceof Error ? error.message : "Couldn’t save your note.");
      }
    } finally {
      setSaving(false);
    }
  }

  function loadSaved() {
    setTitle(note.title);
    setContent(note.content);
    setRevision(note.revision);
    setDraftLesson(note.lessonSlug);
    setMessage("");
    pending.current = pending.current.then(() => AsyncStorage.removeItem(key)).catch(() => {
      setMessage("The saved version is open. Couldn’t clear your old local draft.");
    });
  }

  if (removed && !lastNote && !title && !content) return <View style={styles.root}>
    <StudioHeader eyebrow="PERSONAL NOTEBOOK" title="Study Note" />
    {loadingDraft ? <ScreenSkeleton variant="reader" label="Loading study note" style={styles.content} />
      : <Text style={styles.status}>This note is unavailable.</Text>}
  </View>;
  return (
    <View style={styles.root}>
      <StudioHeader eyebrow="PERSONAL NOTEBOOK" title="Study Note" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {!removed && savedNote && <SavedNoteReader key={savedNote.revision} owner={owner} note={savedNote} />}
        {!removed && savedNote?.lessonSlug && <Pressable accessibilityRole="link"
          onPress={() => router.push({ pathname: "/learn/revision/[slug]", params: { slug: savedNote.lessonSlug! } })}>
          <Text style={styles.link}>Open lesson revision →</Text>
        </Pressable>}
        <Text accessibilityRole="header" style={styles.heading}>{removed ? "Recovered draft" : "Edit note"}</Text>
        <TextInput accessibilityLabel="Note title" style={styles.input} value={title} maxLength={120} editable={!loadingDraft && !saving} onChangeText={(next) => edit(next, content)} />
        <NoteLessonPicker value={draftLesson} disabled={loadingDraft || saving}
          onChange={lessonSlug => edit(title, content, revision, lessonSlug)} />
        <TextInput accessibilityLabel="Note content" style={[styles.input, styles.body]} value={content} maxLength={10000} multiline editable={!loadingDraft && !saving} onChangeText={(next) => edit(title, next)} />
        {removed && !message && <Text style={styles.message}>This note was removed elsewhere. Save your draft as a copy.</Text>}
        {!!message && <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>}
        {conflict === "unknown" && <Pressable accessibilityRole="button" disabled={saving} onPress={checkSaved}>
          <Text style={styles.message}>Check saved version</Text>
        </Pressable>}
        {changed && !conflict && <>
          <Text style={styles.message}>Saved version: {note.title}</Text>
          <Text style={styles.message}>{note.content}</Text>
          <Pressable accessibilityRole="button" disabled={saving} onPress={loadSaved}><Text style={styles.message}>Use saved version</Text></Pressable>
          <Pressable accessibilityRole="button" disabled={saving} onPress={() => {
            edit(title, content, note.revision);
            setMessage("Save changes to replace the saved version with your draft.");
          }}><Text style={styles.message}>Keep my draft</Text></Pressable>
        </>}
        {(changed || removed) && <Pressable accessibilityRole="button" disabled={saving}
          onPress={() => void save(true)} style={styles.button}><Text style={styles.buttonText}>Save as a copy</Text></Pressable>}
        {!removed && !changed && !conflict && <Pressable accessibilityRole="button" onPress={() => void save()} disabled={loadingDraft || saving} style={styles.button}>
          <Text style={styles.buttonText}>{saving ? "Saving…" : "Save changes"}</Text>
        </Pressable>}
      </ScrollView>
    </View>
  );
}

export default withLearningAccess(NoteScreen);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  content: { padding: SPACING.xl, gap: 14 },
  heading: { fontFamily: FONTS.serif, fontSize: 26, color: PAPER_THEME.ink },
  link: { color: PAPER_THEME.jade[700], fontFamily: FONTS.outfitSemiBold, paddingVertical: SPACING.sm },
  reading: { color: PAPER_THEME.ink, fontFamily: FONTS.outfit, fontSize: 17, lineHeight: 28 },
  status: { margin: SPACING.xl, color: PAPER_THEME.muted, fontFamily: FONTS.outfit },
  input: { borderWidth: 1, borderColor: PAPER_THEME.borderStrong, borderRadius: RADII.md, padding: 12, color: PAPER_THEME.ink, fontFamily: FONTS.outfit },
  body: { minHeight: 210, textAlignVertical: "top" },
  message: { color: PAPER_THEME.muted, fontFamily: FONTS.outfit },
  button: { backgroundColor: PAPER_THEME.vermilion[600], padding: 12, alignItems: "center", borderRadius: RADII.pill },
  buttonText: { color: "#fff", fontFamily: FONTS.outfitSemiBold },
});
