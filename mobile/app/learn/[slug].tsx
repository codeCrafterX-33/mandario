import { LaoshiMessage } from "@/components/LaoshiMessage";
import Animated, { FadeInDown, ZoomIn, useReducedMotion } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { recordPractice } from "@/features/home/practice";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { FixedStudyHeader, StudyBackLink } from "@/components/FixedStudyHeader";
import { apiFetch, assetUrl } from "@/api/client";
import type { MobileLessonResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { withLearningAccess } from "@/auth/withLearningAccess";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { usePreviousPage } from "@/components/usePreviousPage";
import { LessonActivitySelector } from "@/features/learn/LessonActivitySelector";
import { CourseRubyText } from "@/features/learn/CoursePinyinText";
import { LessonStepView } from "@/features/learn/LessonStepView";
import { readLessonResume, resumeActivity } from "@/features/learn/lessonResume";
import { LessonAudioDock } from "@/features/learn/LessonAudioDock";
import { useLessonPlayback, type LessonAudioPrompt } from "@/features/learn/useLessonPlayback";
import { lessonReadingKey, lessonTextSizes, lessonTitleRuby, lessonToneColors, readLessonReading, type LessonReading } from "@/features/learn/lessonPresentation";

const lessonInk = "#28261f";
const lessonTeal = "#175a67";
const accents = { coral: "#bd4938", blue: "#246d87", jade: "#2c6e58", amber: "#a6621c" };
const lessonSerif = Platform?.OS === "android" ? "serif" : "Georgia";

export default withLearningAccess(LessonStudioScreen);

function LessonStudioScreen() {
  const { slug, activity, from, word } = useLocalSearchParams<{ slug: string; activity?: string; from?: string; word?: string }>();
  const { userId, getToken } = useMandarioAuth();
  const router = useRouter();
  const { data, isPending, refetch } = useQuery({
    queryKey: ["mobile-lesson", userId, slug],
    enabled: Boolean(slug),
    queryFn: async () => apiFetch<MobileLessonResponse>(`/api/mobile/courses/${encodeURIComponent(slug)}`, { token: await getToken() }),
  });
  const previous = usePreviousPage(data?.lesson?.title ?? "Guided course");
  const track = data?.lesson?.trackId ?? "elementary-1";
  const trackLabel = track.startsWith("hsk-") ? "Mandario HSK " + track.slice(4) : "All adventures";
  function backToShelf() {
    if (from === "books" && router.canGoBack()) router.back();
    else router.replace({ pathname: "/learn/books", params: { track } });
  }
  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
        <Image source={{ uri: assetUrl("/images/mandario/learn-study-painting.webp") }} style={StyleSheet.absoluteFill} contentFit="cover" />
        <View style={styles.wash} />
      </View>
      <View style={styles.header}>
        <FixedStudyHeader color="#fff8ed" horizontalPadding={14}>
          <StudyBackLink label={data?.lesson ? trackLabel : previous.label} onPress={data?.lesson ? backToShelf : previous.goBack} />
        </FixedStudyHeader>
      </View>
      {data?.lesson && !data.lesson.steps?.length ? (
        <View style={styles.content}><Text style={styles.body}>No activities are available for this lesson yet.</Text></View>
      ) : data?.lesson ? (
        <Lesson key={`${userId}:${slug}:${activity ?? ""}:${word ?? ""}`} data={data} activity={activity} from={from}
          initialWord={activity && typeof word === "string" && data.characterDrills?.words[word]?.activity === activity ? word : undefined}
          trackLabel={trackLabel} backToShelf={backToShelf} />
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {slug && isPending ? <ScreenSkeleton variant="lesson" label="Loading lesson" /> : (
            <View style={styles.panel}>
              <Text accessibilityRole="alert" style={styles.stepTitle}>Lesson unavailable</Text>
              <Text style={styles.body}>Check your connection and sign in to open this lesson.</Text>
              {slug && <Action label="Try again" onPress={() => void refetch()} />}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

function Lesson({ data, activity, from, trackLabel, backToShelf, initialWord }: {
  initialWord?: string;
  data: MobileLessonResponse; activity?: string; from?: string; trackLabel: string; backToShelf: () => void;
}) {
  const reduced = useReducedMotion();
  const { lesson, nextLessonSlug } = data;
  const { userId, getToken } = useMandarioAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const storageKey = `mandario:activity:${userId}:${lesson.slug}`;
  const lessonQuery = ["mobile-lesson", userId, lesson.slug];
  const scroll = useRef<ScrollView>(null);
  const panelY = useRef(0);
  const [pendingWord, setPendingWord] = useState(initialWord);
  const storageQueue = useRef(Promise.resolve());
  const serverStamps = useRef(data.completedSteps);
  const latest = useRef({ activity: "", stamps: [] as string[] });
  const syncing = useRef(false);
  const [selection, setSelection] = useState<string>();
  const [stamps, setStamps] = useState<string[]>(data.completedSteps);
  const defaultPinyin = lesson.defaultPinyin ?? true;
  const readingRef = useRef(readLessonReading(null, defaultPinyin));
  const [reading, setReading] = useState(readingRef.current);
  const [readingReady, setReadingReady] = useState(false);
  const readingChanged = useRef(false);
  const readingWrites = useRef(Promise.resolve());
  const { pinyin, size, tipDismissed } = reading;
  const scale = lessonTextSizes.find(entry => entry.id === size)?.scale ?? 1;
  const [audio, setAudio] = useState<{ stepId: string; prompt: LessonAudioPrompt } | null>(null);
  const [round, setRound] = useState(0);
  const [status, setStatus] = useState<"loading" | "saved" | "saving" | "failed">("loading");
  const [storageError, setStorageError] = useState(false);
  const [wordBusy, setWordBusy] = useState(false);
  const [wordError, setWordError] = useState(false);
  const savedWords = new Set(data.savedWords.map(({ hanzi }) => hanzi));
  const index = Math.max(0, lesson.steps.findIndex(({ id }) => id === selection));
  const step = lesson.steps[index];
  const firstMissing = lesson.steps.find(({ id }) => !stamps.includes(id));
  const finished = lesson.steps.length > 0 && !firstMissing;
  const track = lesson.trackId ?? "elementary-1";
  const hsk = track.startsWith("hsk-");
  const accent = accents[lesson.color] ?? accents.coral;
  const playback = useLessonPlayback(track, getToken, `${step?.id}:${round}`);
  const selectedAudio = audio?.stepId === step?.id ? audio?.prompt : null;
  const ruby = pinyin ? lessonTitleRuby(lesson.chinese, lesson.pinyin) : null;
  const publishAudio = useCallback((prompt: LessonAudioPrompt | null) => {
    if (!step?.id) return;
    const stepId = step.id;
    setAudio(current => {
      if (!prompt) return current?.stepId === stepId ? null : current;
      if (current?.stepId === stepId && current.prompt.text === prompt.text &&
        current.prompt.label === prompt.label && current.prompt.role === prompt.role) return current;
      return { stepId, prompt };
    });
  }, [step?.id]);

  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem(lessonReadingKey).catch(() => null).then(raw => {
      if (!alive) return;
      if (!readingChanged.current) {
        readingRef.current = readLessonReading(raw, defaultPinyin);
        setReading(readingRef.current);
      }
      setReadingReady(true);
    });
    return () => { alive = false; };
  }, [defaultPinyin]);

  function changeReading(patch: Partial<LessonReading>) {
    readingChanged.current = true;
    readingRef.current = { ...readingRef.current, ...patch };
    setReading(readingRef.current);
    const snapshot = JSON.stringify(readingRef.current);
    readingWrites.current = readingWrites.current.catch(() => {}).then(() => AsyncStorage.setItem(lessonReadingKey, snapshot));
    void readingWrites.current.catch(() => {});
  }

  async function sync() {
    if (syncing.current) return;
    syncing.current = true;
    try {
      setStatus("saving");
      while (true) {
        const pending = latest.current.stamps.filter((id) => !serverStamps.current.includes(id));
        if (pending.length === 0) break;
        const token = await getToken();
        if (!token) throw new Error("No session");
        const response = await apiFetch<{ completedSteps: string[] }>("/api/learn/progress", {
          method: "POST", token,
          body: { type: "step", lessonSlug: lesson.slug, stepId: pending[0] },
        });
        if (!response?.completedSteps?.includes(pending[0])) throw new Error("Stamp was not saved");
        serverStamps.current = response.completedSteps;
        const merged = Array.from(new Set([...response.completedSteps, ...latest.current.stamps]));
        latest.current = { ...latest.current, stamps: merged };
        setStamps(merged);
        queryClient.setQueryData<MobileLessonResponse>(lessonQuery, (existing) => existing && { ...existing, completedSteps: response.completedSteps });
        void queryClient.invalidateQueries({ queryKey: ["mobile-courses"] });
        void queryClient.invalidateQueries({ queryKey: ["mobile-bootstrap"] });
      }
      setStatus("saved");
    } catch {
      setStatus("failed");
    } finally {
      syncing.current = false;
    }
  }

  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem(storageKey).catch(() => null).then((raw) => {
      if (!alive) return;
      const steps = lesson.steps.map(({ id }) => id);
      const local = readLessonResume(raw, steps);
      const merged = Array.from(new Set([...serverStamps.current, ...local.stamps]));
      const previous = lesson.steps.find(({ id }) => id === local.activity);
      const passedCheckpoint = previous?.kind === "challenge" && merged.includes(previous.id);
      const selected = resumeActivity(steps, merged, activity,
        passedCheckpoint ? steps.find(id => !merged.includes(id)) ?? previous.id : local.activity);
      if (!selected) return;
      latest.current = { activity: selected, stamps: merged };
      setStamps(merged);
      setSelection(selected);
      void sync();
    });
    void getToken().then(async token => {
      if (!token) return;
      const visit = await apiFetch<{ synced: boolean }>("/api/learn/progress", {
        method: "POST", token, body: { type: "visit", lessonSlug: lesson.slug },
      });
      if (visit?.synced) void queryClient.invalidateQueries({ queryKey: ["mobile-bootstrap"] });
    }).catch(() => {});
    return () => { alive = false; };
    // The keyed lesson owns this one-time restoration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  useEffect(() => {
    if (status !== "failed") return;
    const listener = AppState.addEventListener("change", state => {
      if (state === "active") void sync();
    });
    return () => listener.remove();
  }, [status, sync]);

  function select(next: string, completed?: string) {
    const nextStamps = completed ? Array.from(new Set([...latest.current.stamps, completed])) : latest.current.stamps;
    if (completed) {
      recordPractice(userId, "lesson:" + lesson.slug + ":" + completed);
      if (nextStamps.length > latest.current.stamps.length) {
        const feedback = nextStamps.length === lesson.steps.length
          ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
          : Haptics.selectionAsync();
        void feedback.catch(() => {});
      }
    }
    latest.current = { activity: next, stamps: nextStamps };
    setSelection(next);
    setStamps(nextStamps);
    const snapshot = JSON.stringify(latest.current);
    storageQueue.current = storageQueue.current.catch(() => {}).then(() => AsyncStorage.setItem(storageKey, snapshot));
    void storageQueue.current.then(() => setStorageError(false), () => setStorageError(true));
    if (completed) void sync();
    if (next !== selection) requestAnimationFrame(() => scroll.current?.scrollTo({ y: panelY.current, animated: false }));
  }

  async function toggleWord(word: { hanzi: string; pinyin: string; meaning: string }) {
    if (wordBusy) return;
    setWordBusy(true);
    setWordError(false);
    try {
      const token = await getToken();
      if (!token) throw new Error("No session");
      const removing = savedWords.has(word.hanzi);
      await apiFetch("/api/learn/progress", { method: "POST", token, body: { type: "word", word, action: removing ? "remove" : "save" } });
      queryClient.setQueryData<MobileLessonResponse>(lessonQuery, (existing) => existing && {
        ...existing, savedWords: removing ? existing.savedWords.filter(({ hanzi }) => hanzi !== word.hanzi) : [...existing.savedWords, word],
      });
      for (const key of ["mobile-courses", "mobile-bootstrap", "mobile-vocabulary", "mobile-word-bank"]) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
    } catch {
      setWordError(true);
    } finally {
      setWordBusy(false);
    }
  }

  function openRevision() {
    const returnActivity = selection ?? activity;
    router.push({ pathname: "/learn/revision/[slug]", params: { slug: lesson.slug, fromLesson: "1", ...(returnActivity ? { returnActivity } : {}) } });
  }

  return (
    <>
      <ScrollView ref={scroll} contentContainerStyle={[styles.content, selectedAudio && styles.audioSpace]} showsVerticalScrollIndicator={false}>
        <View style={styles.row}>
          <Action tone="teal" label="Lesson revision →" onPress={openRevision} />
          <Action label="Write a study note ↗" onPress={() => router.push({ pathname: "/profile/notes", params: { lesson: lesson.slug } })} />
        </View>
        <View style={styles.studyControls}>
          <View style={styles.sizePicker}>
            {lessonTextSizes.map(option => <Pressable key={option.id} accessibilityRole="button" accessibilityLabel={option.name}
              accessibilityState={{ selected: size === option.id }} onPress={() => changeReading({ size: option.id })}
              style={[styles.sizeButton, size === option.id && styles.sizeActive]}>
              <Text style={[styles.sizeLabel, size === option.id && styles.controlOnText]}>{option.label}</Text>
            </Pressable>)}
          </View>
          <Pressable accessibilityRole="switch" accessibilityLabel={`Pinyin: ${pinyin ? "On" : "Off"}`} accessibilityState={{ checked: pinyin }}
            onPress={() => changeReading({ pinyin: !pinyin })} style={[styles.pinyinToggle, pinyin && styles.pinyinOn]}>
            <Text style={[styles.pinyinLabel, pinyin && styles.controlOnText]}>● Pinyin: {pinyin ? "On" : "Off"}</Text>
          </Pressable>
        </View>
        {readingReady && pinyin && !tipDismissed && (
          <View style={styles.tip}>
            <LaoshiMessage message="Use A / A+ / A++ to resize text. Try Pinyin Off when you’re ready to read Hanzi on its own." />
            <View style={styles.tipActions}>
              <Action tone="ink" label="Try Pinyin Off →" onPress={() => changeReading({ pinyin: false })} />
              <Pressable accessibilityRole="button" accessibilityLabel="Dismiss study controls tip" style={styles.dismiss}
                onPress={() => changeReading({ tipDismissed: true })}><Text style={styles.dismissText}>×</Text></Pressable>
            </View>
          </View>
        )}
        <View style={styles.hero}>
          <View style={styles.heroCopy}>
            <Text style={styles.eyebrow}>{hsk ? trackLabel.toUpperCase() + " · " : ""}UNIT {lesson.unitNumber} · LESSON {lesson.number}</Text>
            <Text accessibilityRole="header" style={styles.title}>{lesson.title}</Text>
            {ruby ? (
              <View accessible accessibilityLabel={lesson.chinese + ", " + lesson.pinyin} style={styles.ruby}>
                {ruby.map(({ glyph, reading, tone }, i) => <View key={i} style={styles.rubyGlyph}>
                  <Text style={[styles.rubyPinyin, { color: lessonToneColors[tone] }]}>{reading || " "}</Text>
                  <Text style={[styles.chinese, { color: accent }]}>{glyph}</Text>
                </View>)}
              </View>
            ) : (
              <View>
                {pinyin && Boolean(lesson.pinyin) && <Text style={styles.rubyPinyin}>{lesson.pinyin}</Text>}
                <Text style={[styles.chinese, { color: accent }]}>{lesson.chinese}</Text>
              </View>
            )}
            <Text style={styles.subtitle}>{lesson.subtitle}</Text>
          </View>
          <Animated.View key={stamps.length} entering={reduced ? undefined : ZoomIn.duration(200)}>
            <View accessible accessibilityLabel={`${stamps.length} of ${lesson.steps.length} stamps`}
              style={[styles.seal, { borderColor: accent }]}>
              <Text style={[styles.sealCount, { color: accent }]}>{stamps.length}</Text>
              <Text style={[styles.sealLabel, { color: accent }]}>{finished ? "✓ Completed" : `of ${lesson.steps.length} stamps`}</Text>
            </View>
          </Animated.View>
        </View>
        {!selection ? (
          <ScreenSkeleton variant="activity" label="Restoring your lesson activity" />
        ) : (
          <Text accessibilityLiveRegion="polite" style={styles.sync}>{status === "saved" ? "Progress synced to your account" : status === "failed" ? "Changes couldn’t sync. Try again when you’re connected." : "Saving changes…"}</Text>
        )}
        {storageError && <Text accessibilityLiveRegion="polite" style={styles.body}>This device couldn’t save your place. Keep the lesson open until your stamps sync.</Text>}
        {status === "failed" && <Action label="Retry saving" onPress={() => void sync()} />}
        {wordError && <Text accessibilityLiveRegion="polite" style={styles.body}>Couldn’t update your word bank. Try the word again.</Text>}
        {selection && <LessonActivitySelector steps={lesson.steps} currentIndex={index}
          stamps={stamps} onSelect={id => select(id)} />}
        {finished && (
          <View style={styles.panel}>
            <Text style={styles.stamp}>✓ ALL STAMPS COLLECTED</Text>
            <LaoshiMessage celebrate message="Well done! You’ve completed this lesson."/>
            {data.vocabularyDeckReady && <Action label="Review this lesson’s flashcards →"
              onPress={() => router.push({ pathname: "/vocabulary", params: { track: lesson.trackId ?? "elementary-1", lesson: String(lesson.number) } })} />}
            {data.unitCheckpoint && <Action label={`Take Unit ${data.unitCheckpoint.unitNumber} Checkpoint →`}
              onPress={() => router.push({ pathname: "/exam/[slug]", params: { slug: data.unitCheckpoint!.slug } })} />}
            {nextLessonSlug && <Action label="Start next lesson →" onPress={() => router.replace({ pathname: "/learn/[slug]", params: { slug: nextLessonSlug, ...(from === "books" || from === "home" ? { from } : {}) } })} />}
            <Action label="Back to bookshelf →" onPress={backToShelf} />
            <Action label="Practise again" onPress={() => { setRound(round + 1); select(lesson.steps[0].id); }} />
          </View>
        )}
        {selection && step && (
          <Animated.View key={step.id} entering={reduced ? undefined : FadeInDown.duration(190)} style={styles.panel} onLayout={({ nativeEvent }) => { panelY.current = nativeEvent.layout.y; }}>
            <View pointerEvents="none" style={styles.notebookLine} />
            <Text style={styles.eyebrow}>{step.eyebrow}</Text>
            <CourseRubyText heading text={step.title} showPinyin={pinyin && step.kind === "grammar"}
              style={{ ...styles.stepTitle, fontSize: 29 * scale }} readingSize={14 * scale} />
            <CourseRubyText text={step.intro} showPinyin={pinyin && step.kind === "grammar"}
              style={{ ...styles.body, fontSize: 15 * scale, lineHeight: 24 * scale }} readingSize={12 * scale} />
            <LessonStepView key={`${step.id}:${round}`} lesson={lesson} step={step} savedHanzi={savedWords}
              characterDrills={data.characterDrills} initialWord={step.id === activity ? pendingWord : undefined}
              onWordReady={(offset) => {
                setPendingWord(undefined);
                scroll.current?.scrollTo({ y: panelY.current + offset, animated: false });
              }}
              showPinyin={pinyin} largeText={size !== "md"} extraLargeText={size === "xl"} onAudioPrompt={publishAudio}
              playback={playback} writingOwner={userId} hasCharacterLabSet={data.hasCharacterLabSet} onToggleSaveWord={toggleWord} onPass={() => select(step.id, step.id)} />
            {step.kind === "challenge" && stamps.includes(step.id) && firstMissing && (
              <>
                <Text accessibilityLiveRegion="polite" style={styles.body}>
                  Checkpoint passed! Finish the remaining activities to complete this lesson.
                </Text>
                <Action label={`Continue: ${firstMissing.title} →`} onPress={() => select(firstMissing.id)} />
              </>
            )}
            <View style={styles.bottom}>
              <Action tone="plain" label="← Previous" disabled={index === 0} onPress={() => select(lesson.steps[index - 1].id)} />
              {step.kind !== "challenge" && <Action tone="ink" label="I practised this · collect stamp →" onPress={() => select(lesson.steps[index + 1]?.id ?? step.id, step.id)} />}
            </View>
          </Animated.View>
        )}
      </ScrollView>
      {selectedAudio && <LessonAudioDock key={step.id} prompt={selectedAudio} playback={playback} />}
    </>
  );
}

function Action({ label, onPress, tone = "outline", disabled = false }: {
  label: string; onPress: () => void; tone?: "outline" | "teal" | "ink" | "plain"; disabled?: boolean;
}) {
  const solid = tone === "teal" || tone === "ink";
  return (
    <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }} onPress={onPress}
      style={[styles.action, tone === "teal" && styles.teal, tone === "ink" && styles.inkButton, tone === "plain" && styles.plain, disabled && styles.disabled]}>
      <Text style={[styles.actionText, solid && styles.controlOnText, tone === "plain" && styles.plainText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#f2eadb" },
  header: { backgroundColor: "#100d09", paddingBottom: 5 },
  wash: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(250,245,233,0.72)" },
  content: { width: "100%", maxWidth: 920, alignSelf: "center", paddingHorizontal: 14, paddingTop: 24, gap: 14, paddingBottom: 40 },
  audioSpace: { paddingBottom: 90 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  studyControls: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 6 },
  sizePicker: { flexDirection: "row", alignItems: "center", padding: 2, borderRadius: 44, borderWidth: 1, borderColor: "#cdbfa9", backgroundColor: "#fffcf5" },
  sizeButton: { paddingVertical: 4, paddingHorizontal: 4, minWidth: 44, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 40 },
  sizeActive: { backgroundColor: lessonInk },
  sizeLabel: { color: "#5b5245", fontWeight: "600", fontSize: 14 },
  pinyinToggle: { minHeight: 44, paddingHorizontal: 9, justifyContent: "center", borderColor: lessonTeal, borderWidth: 1, borderRadius: 40, backgroundColor: "#fffcf5" },
  pinyinOn: { backgroundColor: lessonTeal },
  pinyinLabel: { color: lessonTeal, fontWeight: "600", textTransform: "uppercase", fontSize: 12 },
  controlOnText: { color: "#fffaf0" },
  tip: { gap: 8, borderWidth: 1, borderRadius: 14, borderColor: "#d4b180", backgroundColor: "#f8edda", padding: 10 },
  tipActions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  dismiss: { minHeight: 44, minWidth: 44, alignItems: "center", justifyContent: "center" },
  dismissText: { fontSize: 13, color: lessonInk },
  hero: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginTop: 10 },
  heroCopy: { flex: 1, minWidth: 0, gap: 10 },
  eyebrow: { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1.6, color: lessonInk },
  title: { fontFamily: lessonSerif, fontSize: 32, color: lessonInk },
  chinese: { fontSize: 29 },
  ruby: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end", gap: 2 },
  rubyGlyph: { alignItems: "center" },
  rubyPinyin: { fontSize: 12, fontWeight: "700", color: lessonTeal },
  subtitle: { fontSize: 15, lineHeight: 23, color: "#665e50", marginTop: 8 },
  seal: { width: 72, minHeight: 72, borderRadius: 44, borderWidth: 1.7, borderStyle: "dashed", alignItems: "center", justifyContent: "center", transform: [{ rotate: "8deg" }], paddingVertical: 5, paddingHorizontal: 2 },
  sealCount: { fontFamily: lessonSerif, fontSize: 27 },
  sealLabel: { fontSize: 9, textAlign: "center" },
  stamp: { color: "#bd4938", fontWeight: "700", fontSize: 12 },
  sync: { fontSize: 12, color: "#665e50" },
  panel: { paddingTop: 22, paddingBottom: 22, paddingLeft: 28, paddingRight: 14, gap: 12, backgroundColor: "#fffcf5", borderTopLeftRadius: 7, borderBottomLeftRadius: 7, borderTopRightRadius: 22, borderBottomRightRadius: 22, borderWidth: 1, borderLeftWidth: 6, borderColor: "#c9b99d", borderLeftColor: "#8c4d3d", shadowColor: "#4f3924", shadowOpacity: 0.14, shadowRadius: 9, shadowOffset: { width: 4, height: 6 }, elevation: 2 },
  notebookLine: { position: "absolute", top: 20, bottom: 20, left: 10, width: 1, backgroundColor: "#e2d4bc" },
  stepTitle: { fontFamily: lessonSerif, color: lessonInk },
  body: { fontSize: 15, color: "#665e50" },
  bottom: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 8, paddingTop: 12, borderTopColor: "#e6dfd0", borderTopWidth: 1 },
  action: { minHeight: 46, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12, borderWidth: 1, borderColor: lessonTeal, backgroundColor: "#fffaf0", justifyContent: "center", maxWidth: "100%" },
  actionText: { color: lessonTeal, fontSize: 13, fontWeight: "700" },
  teal: { backgroundColor: lessonTeal },
  inkButton: { borderRadius: 40, backgroundColor: lessonInk, borderColor: lessonInk },
  plain: { backgroundColor: "transparent", borderColor: "transparent", paddingHorizontal: 2 },
  plainText: { fontSize: 12, color: lessonInk, flexShrink: 1 },
  disabled: { opacity: 0.45 },
});
