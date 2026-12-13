import React, { useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { randomUUID } from "expo-crypto";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react-native";
import { apiFetch } from "@/api/client";
import type { MobileStudyNotesResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { StudioHeader } from "@/components/StudioHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { NoteLessonPicker } from "@/features/profile/NoteLessonPicker";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

export default function StudyNotesScreen() {
  const { isConfigured, isSignedIn, userId } = useMandarioAuth();
  const router = useRouter();
  const { lesson } = useLocalSearchParams<{ lesson?: string }>();
  const lessonSlug = typeof lesson === "string" && /^[a-z0-9-]{1,100}$/.test(lesson) ? lesson : null;
  if (!isSignedIn || !userId) return (
    <View style={styles.root}>
      <StudioHeader eyebrow="PERSONAL NOTEBOOK" title="Study Notes" />
      <View style={styles.content}>
        <Text style={styles.body}>Sign in to create and sync your personal study notes across web and mobile.</Text>
        {isConfigured && <Pressable accessibilityRole="button" style={styles.primaryBtn} onPress={() => router.push({
          pathname: "/(auth)/sign-in", params: { returnTo: "/profile/notes" + (lessonSlug ? "?lesson=" + lessonSlug : "") },
        })}><Text style={styles.primaryBtnText}>Sign in</Text></Pressable>}
      </View>
    </View>
  );
  return <Notebook key={userId + ":" + lessonSlug} owner={userId} initialLesson={lessonSlug} />;
}

type Draft = { id: string; title: string; content: string; lessonSlug: string | null };
type NotebookPage = MobileStudyNotesResponse & { count?: number; page?: number; pages?: number };

// Screens can overlap while a request is in flight. Order local reads, edits
// and compare-before-clear independently of a particular screen's lifetime.
let draftStorage = Promise.resolve();
function queueDraft<T>(action: () => Promise<T>) {
  const task = draftStorage.then(action);
  draftStorage = task.then(() => undefined, () => undefined);
  return task;
}

function Notebook({ owner, initialLesson }: { owner: string; initialLesson: string | null }) {
  const router = useRouter();
  const { getToken } = useMandarioAuth();
  const queryClient = useQueryClient();
  const draftKey = "mandario:notes:new:" + owner + ":" + (initialLesson ?? "");
  const blank = (): Draft => ({ id: randomUUID(), title: "", content: "", lessonSlug: initialLesson });
  const [draft, setDraft] = useState(blank);
  const [ready, setReady] = useState(false);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [creating, setCreating] = useState(false);
  const [conflict, setConflict] = useState(false);
  const posting = useRef(false);

  useEffect(() => {
    let mounted = true;
    void queueDraft(() => AsyncStorage.getItem(draftKey)).then(raw => {
      if (!mounted || !raw) return;
      const saved = JSON.parse(raw);
      if (typeof saved?.id !== "string" || !/^[a-zA-Z0-9-]{1,80}$/.test(saved.id)
        || typeof saved.title !== "string" || typeof saved.content !== "string"
        || !(saved.lessonSlug === null || typeof saved.lessonSlug === "string")) throw Error();
      setDraft(saved);
      setNotice("Your unsaved draft has been restored.");
    }).catch(() => {
      if (mounted) setNotice("Draft recovery is unavailable. Keep this page open until you save.");
    }).finally(() => { if (mounted) setReady(true); });
    return () => { mounted = false; };
  }, [draftKey]);

  function persist(next: Draft) {
    setDraft(next);
    setNotice("");
    void queueDraft(() => AsyncStorage.setItem(draftKey, JSON.stringify(next))).catch(() =>
      setNotice("Couldn’t store your draft. Keep this page open until you save."));
  }

  function edit(fields: Partial<Draft>) {
    if (ready && !posting.current) persist({ ...draft, ...fields });
  }

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["mobile-study-notes", "list", page],
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw Error("Sign in again to read notes.");
      const result = await apiFetch<NotebookPage>("/api/mobile/study-notes?page=" + page, { token });
      if (!Array.isArray(result?.notes)) throw Error("Invalid notebook.");
      return result;
    },
  });

  const handleCreate = async (copy = false) => {
    if (!ready || posting.current) return;
    if (!draft.title.trim() || !draft.content.trim()) { setError("Enter a title and note."); return; }
    const outgoing = copy ? { ...draft, id: randomUUID() } : draft;
    if (copy) persist(outgoing);
    posting.current = true;
    setCreating(true);
    setConflict(false);
    setError("");
    try {
      await draftStorage;
      const token = await getToken();
      if (!token) throw Error("Sign in again to save your note.");
      const receipt = await apiFetch<{ saved: boolean }>("/api/study-notes", {
        method: "POST",
        token,
        body: { accountId: owner, note: { ...outgoing, title: outgoing.title.trim(), content: outgoing.content.trim() } },
      });
      if (receipt?.saved !== true) throw Error("Couldn’t confirm your save. Your draft is still here.");
      setNotice("Note saved.");
      await queueDraft(async () => {
        if (await AsyncStorage.getItem(draftKey) === JSON.stringify(outgoing)) {
          await AsyncStorage.removeItem(draftKey);
        }
      }).catch(() => setNotice("Note saved. Its local draft couldn’t be cleared."));
      setDraft(blank());
      setPage(1);
      void queryClient.invalidateQueries({ queryKey: ["mobile-study-notes"] });
      void queryClient.invalidateQueries({ queryKey: ["mobile-profile", owner] });
    } catch (failure) {
      if (failure instanceof Error && "status" in failure && failure.status === 409) setConflict(true);
      setError(failure instanceof Error ? failure.message : "Couldn’t save the note.");
    } finally {
      posting.current = false;
      setCreating(false);
    }
  };

  const handleDelete = async (id: string, revision: number) => {
    setError("");
    try {
      const token = await getToken();
      if (!token) throw Error("Sign in again to delete this note.");
      const receipt = await apiFetch<{ saved: boolean }>("/api/study-notes", {
        method: "DELETE", token, body: { accountId: owner, note: { id, revision } },
      });
      if (receipt?.saved !== true) throw Error("Couldn’t confirm the deletion.");
      if (data?.notes.length === 1) setPage(Math.max(1, page - 1));
      void queryClient.invalidateQueries({ queryKey: ["mobile-profile", owner] });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Couldn’t delete the note.");
    }
    void queryClient.invalidateQueries({ queryKey: ["mobile-study-notes"] });
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <StudioHeader eyebrow="PERSONAL NOTEBOOK" title="Study Notes" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Pressable accessibilityRole="link" onPress={() => router.push("/learn/revision")}>
              <Text style={styles.link}>Browse lesson revision →</Text>
            </Pressable>
            <View style={styles.card}>
              <Text style={styles.eyebrow}>NEW NOTE</Text>
              <TextInput
                style={styles.input}
                placeholder="Note title…"
                placeholderTextColor={PAPER_THEME.subtle}
                accessibilityLabel="Note title"
                value={draft.title}
                maxLength={120}
                editable={ready && !creating}
                onChangeText={title => edit({ title })}
              />
              <NoteLessonPicker value={draft.lessonSlug} disabled={!ready || creating} onChange={lessonSlug => edit({lessonSlug})} />
              <TextInput
                style={[styles.input, { minHeight: 90, textAlignVertical: "top" }]}
                placeholder="Write grammar reminders, phrases, or exam notes…"
                placeholderTextColor={PAPER_THEME.subtle}
                multiline
                accessibilityLabel="Note content"
                value={draft.content}
                maxLength={10000}
                editable={ready && !creating}
                onChangeText={content => edit({ content })}
              />
              <Pressable
                style={styles.primaryBtn}
                accessibilityRole="button"
                onPress={() => handleCreate(conflict)}
                disabled={!ready || creating}
              >
                <Plus color="#fff" size={16} />
                <Text style={styles.primaryBtnText}>
                  {creating ? "Saving…" : conflict ? "Save as a copy" : "Save note"}
                </Text>
              </Pressable>
            </View>

            {!!notice && <Text accessibilityLiveRegion="polite" style={styles.muted}>{notice}</Text>}
            {!!error && <Text accessibilityLiveRegion="polite" style={styles.muted}>{error}</Text>}
            <Text accessibilityRole="header" style={styles.eyebrow}>SAVED NOTES{data?.count != null ? " (" + data.count + ")" : ""}</Text>
            {isLoading ? (
              <ScreenSkeleton variant="list" label="Loading saved notes" />
            ) : isError ? (
              <Pressable accessibilityRole="button" onPress={() => void refetch()}>
                <Text style={styles.link}>Couldn’t load your notes. Try again</Text>
              </Pressable>
            ) : !data?.notes.length ? (
              <Text style={styles.muted}>Your saved notes will appear here.</Text>
            ) : (
              (data?.notes ?? []).map((note) => (
                <View key={note.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/profile/notes/[noteId]", params: { noteId: note.id } })} style={{ flex: 1 }}>
                      <Text style={styles.noteTitle}>{note.title}</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Delete ${note.title}`}
                      onPress={() => Alert.alert("Delete this note?", note.title, [
                        { text: "Cancel", style: "cancel" },
                        { text: "Delete", style: "destructive", onPress: () => void handleDelete(note.id, note.revision) },
                      ])}
                    >
                      <Trash2 color={PAPER_THEME.subtle} size={18} />
                    </Pressable>
                  </View>
                  <Text style={styles.body} numberOfLines={3}>{note.content}</Text>
                  {note.lessonSlug && <Pressable accessibilityRole="link"
                    onPress={() => router.push({ pathname: "/learn/revision/[slug]", params: { slug: note.lessonSlug! } })}>
                    <Text style={styles.link}>Open lesson revision →</Text>
                  </Pressable>}
                </View>
              ))
            )}
            {data?.pages != null && data.pages > 1 && (
              <View style={styles.rowBetween}>
                <Pressable accessibilityRole="button" disabled={(data.page ?? page) <= 1}
                  onPress={() => setPage((data.page ?? page) - 1)}>
                  <Text style={styles.link}>Previous page</Text>
                </Pressable>
                <Text style={styles.muted}>Page {data.page ?? page} of {data.pages}</Text>
                <Pressable accessibilityRole="button" disabled={(data.page ?? page) >= data.pages}
                  onPress={() => setPage((data.page ?? page) + 1)}>
                  <Text style={styles.link}>Next page</Text>
                </Pressable>
              </View>
            )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  content: { padding: SPACING.xl, gap: SPACING.lg, paddingBottom: 48 },
  card: {
    backgroundColor: PAPER_THEME.cardSolid,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: PAPER_THEME.border,
    padding: SPACING.lg,
    gap: 10,
  },
  eyebrow: { fontFamily: FONTS.monoBold, fontSize: 10, color: PAPER_THEME.vermilion[600] },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  noteTitle: { fontFamily: FONTS.serif, fontSize: 22, color: PAPER_THEME.ink, flex: 1 },
  input: {
    backgroundColor: PAPER_THEME.bg,
    borderWidth: 1,
    borderColor: PAPER_THEME.borderStrong,
    borderRadius: RADII.md,
    padding: SPACING.md,
    fontFamily: FONTS.outfit,
    fontSize: 14,
    color: PAPER_THEME.ink,
  },
  primaryBtn: {
    flexDirection: "row",
    gap: 6,
    backgroundColor: PAPER_THEME.vermilion[500],
    borderRadius: RADII.pill,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: { fontFamily: FONTS.outfitSemiBold, fontSize: 14, color: "#fff" },
  body: { fontFamily: FONTS.outfit, fontSize: 14, lineHeight: 20, color: PAPER_THEME.ink },
  muted: { fontFamily: FONTS.outfit, fontSize: 14, color: PAPER_THEME.muted },
  link: { color: PAPER_THEME.jade[700], fontFamily: FONTS.outfitSemiBold, paddingVertical: SPACING.sm },
});
