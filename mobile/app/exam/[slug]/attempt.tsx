import { withLearningAccess } from "@/auth/withLearningAccess";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  AppState,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { checkpointEnglish } from "@/features/exam/elementaryPromptEnglish";
import { CheckpointHeader, CheckpointQuestion, CheckpointSkeleton, CheckpointTools, checkpointStyles, elementaryUnit, useCheckpointLayout } from "@/features/exam/ElementaryCheckpoint";
import { StatusBar } from "expo-status-bar";
import { useIsFocused } from "@react-navigation/native";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Flag, Grid, Volume2 } from "lucide-react-native";
import { apiFetch, assetUrl } from "@/api/client";
import type { MobileAttemptResponse, MobileExamDetailResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { useMandarioAudio } from "@/audio/useMandarioAudio";
import { StudioHeader } from "@/components/StudioHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import {
  readLocalAttemptBackup,
  storeLocalAttemptBackup,
} from "@/features/exam/attemptRecovery";
import { createAttemptSync, type AttemptDifference, type AttemptSheet, type WriteKind, type WriteResult } from "@/features/exam/attemptSync";
import { ExamPainting } from "@/features/exam/GlowingExamCard";
import { ExamQuestionContent, ExamOptionContent } from "@/features/exam/ExamQuestionContent";
import { examMode, followPaper, paperSource, takePlayback, type PlaybackState } from "@/features/exam/timedPaper";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

function formatClock(ms: number) {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default withLearningAccess(ExamAttemptRoute);

function ExamAttemptRoute() {
  const [generation, setGeneration] = useState(0);
  const reload = useCallback(() => setGeneration((value) => value + 1), []);
  const { slug, attemptId } = useLocalSearchParams<{ slug: string; attemptId?: string }>();
  const { getToken, userId } = useMandarioAuth();
  const exam = useQuery({
    queryKey: ["mobile-exam-resume", userId, slug],
    enabled: Boolean(slug && userId && !attemptId),
    queryFn: async () => apiFetch<MobileExamDetailResponse>(
      `/api/mobile/exams/${encodeURIComponent(slug)}`,
      { token: await getToken() },
    ),
  });
  if (attemptId) return <ExamAttemptScreen key={`${userId}:${attemptId}:${generation}`} reload={reload} />;
  const unit = elementaryUnit(slug);
  if (unit && exam.isPending && userId) return <View style={styles.root}>
    <StatusBar style="dark" />
    <ExamPainting attempt />
    <CheckpointHeader unit={unit} />
    <CheckpointSkeleton />
  </View>;
  if (exam.isPending && userId && slug) return <View style={styles.root}>
    <StudioHeader title="Exam paper" eyebrow="HSK SIMULATION" />
    <ScreenSkeleton variant="exam" label="Finding your exam" style={styles.content} />
  </View>;
  if (exam.data?.activeAttempt) {
    return <Redirect href={{ pathname: "/exam/[slug]/attempt", params: { slug, attemptId: exam.data.activeAttempt.attemptId } }} />;
  }
  return <Redirect href={{ pathname: "/exam/[slug]", params: { slug } }} />;
}

function ExamAttemptScreen({ reload }: { reload: () => void }) {
  const { slug, attemptId } = useLocalSearchParams<{ slug: string; attemptId: string }>();
  const reduced = useReducedMotion();
  const { large } = useCheckpointLayout();
  const { bottom } = useSafeAreaInsets();
  const router = useRouter();
  const { userId, getToken } = useMandarioAuth();
  const { play, stop } = useMandarioAudio();

  const [data, setData] = useState<MobileAttemptResponse>();
  const [sheet, setSheet] = useState<AttemptSheet>({ selectedAnswers: {}, reviewQuestionIds: [], currentQuestionIndex: 0 });
  const { selectedAnswers: answers, reviewQuestionIds: reviewIds, currentQuestionIndex: currentIdx } = sheet;
  const [pinyinPreference, setShowPinyin] = useState(true);
  const [showEnglish, setShowEnglish] = useState(false);
  const showPinyin = Boolean(data?.exam.allowPinyinToggle && pinyinPreference);
  const [navOpen, setNavOpen] = useState(false);
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(AppState.currentState == null || AppState.currentState === "active");
  const [audioState, setAudioState] = useState<PlaybackState>("loading");
  const [audioRetry, setAudioRetry] = useState(0);
  const handledRetry = useRef(0);
  const [submitting, setSubmitting] = useState(false);
  const [endedWithDraft, setEndedWithDraft] = useState(false);
  const [sectionNotice, setSectionNotice] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [confirmation, setConfirmation] = useState<"submit" | "reading" | null>(null);
  const [comparison, setComparison] = useState<AttemptDifference[]>();
  const [chosen, setChosen] = useState<string[]>([]);
  const [comparing, setComparing] = useState(false);
  const [message, setMessage] = useState("");
  const [retryKind, setRetryKind] = useState<WriteKind>("save");
  const [storageError, setStorageError] = useState(false);
  const [mediaAuth, setMediaAuth] = useState<Record<string, string>>();
  const automaticSubmit = useRef(false);
  const clockOffset = useRef(0);
  const serverTime = useCallback(() => Date.now() + clockOffset.current, []);
  const [phaseClock, setPhaseClock] = useState(Date.now);
  const pendingSync = useRef<ReturnType<typeof setTimeout> | null>(null);
  const writer = useRef<ReturnType<typeof createAttemptSync> | null>(null);

  // Never initialize an editor from a cached sheet while a fresh GET is pending.
  const { data: initial, isFetchedAfterMount, isError } = useQuery({
    queryKey: ["mobile-attempt", userId, attemptId],
    enabled: Boolean(attemptId),
    refetchOnMount: "always",
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const token = await getToken();
      const paper = await apiFetch<MobileAttemptResponse>(
        `/api/mobile/attempts/${attemptId}`,
        { token },
      );
      // Include time spent reading the local draft in the countdown.
      const offset = Number.isFinite(paper.serverNow) ? paper.serverNow - Date.now() : 0;
      let backup = null;
      let backupUnavailable = false;
      try { backup = await readLocalAttemptBackup(attemptId); }
      catch { backupUnavailable = true; }
      return { paper, backup, offset, backupUnavailable };
    },
  });

  const flush = useCallback(async (kind: WriteKind) => {
    const active = writer.current;
    if (!active || active.blocked) return;
    if (pendingSync.current) clearTimeout(pendingSync.current);
    pendingSync.current = null;
    if (kind !== "save") setSubmitting(true);
    try {
      const outcome = await active.flush(kind);
      if (writer.current !== active) return;
      if (outcome === "complete") router.replace(`/results/${attemptId}`);
      if (outcome === "endedWithDraft") {
        setEndedWithDraft(true);
        setBlocked(true);
      }
      if (outcome === "sectionClosed") {
        setSheet(active.sheet);
        setSectionNotice(true);
      }
      if (outcome === "reading") reload();
      if (outcome === "conflict") setBlocked(true);
      if (outcome !== "ignored") setMessage("");
    } catch (error) {
      if (writer.current !== active) return;
      setRetryKind(kind);
      setMessage(kind === "save" ? "Couldn’t sync your answers. Keep this exam open and try again."
        : error instanceof Error ? error.message : "Couldn’t save the exam. Please try again.");
    } finally {
      if (kind !== "save" && writer.current === active) setSubmitting(false);
    }
  }, [router, attemptId, reload]);

  useEffect(() => {
    if (!initial || !isFetchedAfterMount || isError || writer.current) return;
    const { paper, backup } = initial;
    if (paper.status !== "IN_PROGRESS") {
      takePlayback(attemptId);
      if (backup && JSON.stringify(backup.selectedAnswers) !== JSON.stringify(paper.selectedAnswers)) {
        setData(paper);
        setSheet({ ...backup, currentQuestionIndex: Math.min(backup.currentQuestionIndex, Math.max(0, paper.questions.length - 1)) });
        setEndedWithDraft(true);
        setBlocked(true);
        return;
      }
      if (backup) void storeLocalAttemptBackup(attemptId, null).catch(() => {});
      router.replace(`/results/${attemptId}`);
      return;
    }
    const active = createAttemptSync(paper, backup, async (kind, body) => {
      const token = await getToken();
      if (!token) throw new Error("Sign in again to save this exam.");
      return apiFetch<WriteResult>(`/api/mobile/attempts/${attemptId}`, {
        method: kind === "submit" ? "POST" : "PATCH", token, body,
      });
    }, (draft) => {
      void storeLocalAttemptBackup(attemptId, draft).then(
        () => setStorageError(false), () => setStorageError(true),
      );
    });
    writer.current = active;
    clockOffset.current = initial.offset;
    setPhaseClock(serverTime());
    setData(paper);
    setStorageError(initial.backupUnavailable);
    setSheet(active.sheet);
    setBlocked(active.blocked);
    if (active.dirty && !active.blocked) void flush("save");
  }, [initial, isFetchedAfterMount, isError, router, attemptId, getToken, flush, serverTime]);

  useEffect(() => () => {
    takePlayback(attemptId);
    if (pendingSync.current) clearTimeout(pendingSync.current);
    writer.current?.dispose();
    writer.current = null;
  }, [attemptId]);

  useEffect(() => {
    if (!focused) return;
    const tick = () => {
      if (!data) return;
      const now = serverTime();
      setPhaseClock(now);
      if (now >= Date.parse(data.expiresAt) && !submitting && !blocked && !automaticSubmit.current) {
        automaticSubmit.current = true;
        void flush("submit");
      }
    };
    const subscription = AppState.addEventListener("change", (state) => {
      setForeground(state === "active");
      if (state === "active") tick();
      else if (writer.current?.dirty && !submitting && !blocked) void flush("save");
    });
    setForeground(AppState.currentState == null || AppState.currentState === "active");
    tick();
    const id = setInterval(tick, 1000);
    return () => { clearInterval(id); subscription.remove(); };
  }, [data, submitting, blocked, flush, focused, serverTime]);

  useEffect(() => {
    let alive = true;
    if (!data?.attemptId || !userId) return;
    const refresh = () => void getToken().then((token) => {
      if (alive) setMediaAuth(token ? { Authorization: `Bearer ${token}` } : undefined);
    });
    refresh();
    const timer = setInterval(refresh, 40000);
    return () => { alive = false; clearInterval(timer); };
  }, [data?.attemptId, userId, getToken]);

  const question = data?.questions[currentIdx];
  const remainingMs = data ? Date.parse(data.expiresAt) - phaseClock : null;
  const expired = remainingMs !== null && remainingMs <= 0;
  const phase = !expired ? data?.paperPhases?.find(({ endsAt }) => endsAt > phaseClock) : undefined;
  const locked = expired || Boolean(question && (data?.paperPhases && !phase?.editable.includes(question.section)));
  const paperAudio = !endedWithDraft && phase?.name === "LISTENING" ? data?.paper?.audioUrl : undefined;
  const displayClock = phase ? phase.endsAt - phaseClock : remainingMs;
  const unanswered = data?.questions.filter(q => answers[q.id] === undefined).length ?? 0;
  useEffect(() => {
    if (expired || blocked || (confirmation === "reading" && phase?.name !== "TRANSFER")) setConfirmation(null);
  }, [expired, blocked, confirmation, phase?.name]);

  function confirmAction() {
    setConfirmation(null);
    if (!data || !confirmation || blocked || submitting) return;
    const now = serverTime();
    if (Date.parse(data.expiresAt) <= now) return; // The deadline handler owns automatic submission.
    if (confirmation === "reading" && data.paperPhases?.find(p => p.endsAt > now)?.name !== "TRANSFER") return;
    return flush(confirmation);
  }
  useEffect(() => {
    if (!focused || !foreground || expired) stop();
  }, [focused, foreground, expired, stop]);

  useEffect(() => {
    if (!focused || !foreground || isError || (data && !paperAudio)) {
      takePlayback(attemptId);
      return;
    }
    if (!data?.paper || !paperAudio) return;
    const { listeningSeconds } = data.paper;
    const elapsed = () => (serverTime() - Date.parse(data.startedAt)) / 1000;
    const retry = handledRetry.current !== audioRetry;
    handledRetry.current = audioRetry;
    const control = new AbortController();
    const { signal } = control;
    let dispose: (() => void) | undefined;
    let discardFile: (() => void) | undefined;
    const discard = () => { discardFile?.(); discardFile = undefined; };
    const listen = async () => {
      setAudioState("loading");
      const continuing = takePlayback(attemptId, paperAudio);
      if (continuing) {
        dispose = followPaper(continuing, true, elapsed, listeningSeconds, setAudioState);
        return;
      }
      const token = await getToken();
      if (signal.aborted) return;
      await setAudioModeAsync(examMode);
      if (signal.aborted || elapsed() >= listeningSeconds) return;
      const source = paperSource(paperAudio, token, assetUrl);
      let localUri: string | undefined;
      if (retry && Platform.OS === "ios") {
        const { preparePaperRetry } = await import("@/features/exam/paperRetry");
        const file = await preparePaperRetry(source, signal);
        discardFile = file?.discard;
        if (signal.aborted || elapsed() >= listeningSeconds) return discard();
        localUri = file?.uri;
      }
      const player = createAudioPlayer(localUri ? { uri: localUri } : source, 250);
      dispose = followPaper(player, false, elapsed, listeningSeconds, (state) => {
        if (state === "ended" || state === "unavailable") discard();
        if (!signal.aborted) setAudioState(state);
      });
    };
    void listen().catch(() => { discard(); if (!signal.aborted) setAudioState("unavailable"); });
    return () => { control.abort(); dispose?.(); discard(); };
  }, [attemptId, data, paperAudio, getToken, focused, foreground, isError, serverTime, audioRetry]);

  function confirmLoadSavedAnswers() {
    Alert.alert(
      "Load saved answers?",
      "This will discard the unsynced changes on this device and load the answers saved to your account.",
      [
        { text: "Keep reviewing", style: "cancel" },
        { text: "Load saved answers", style: "destructive", onPress: () => {
          void storeLocalAttemptBackup(attemptId, null).then(reload, () => {
            setMessage("Couldn’t clear the local draft. Please try again.");
          });
        } },
      ],
    );
  }

  async function compareAnswers() {
    const active = writer.current;
    if (!active?.blocked || comparing || !data) return;
    setComparing(true);
    setMessage("");
    try {
      const token = await getToken();
      if (!token) throw new Error("Sign in again to compare answers.");
      const fresh = await apiFetch<MobileAttemptResponse>(`/api/mobile/attempts/${attemptId}`, { token });
      if (active !== writer.current) return;
      if (fresh.attemptId !== data.attemptId) throw new Error("Couldn’t verify this exam. Try again.");
      if (Number.isFinite(fresh.serverNow)) clockOffset.current = fresh.serverNow - Date.now();
      const now = serverTime();
      setPhaseClock(now);
      if (fresh.status !== "IN_PROGRESS" || Date.parse(fresh.expiresAt) <= now) {
        setEndedWithDraft(true);
        return;
      }
      const rows = active.compare(fresh);
      if (!rows) throw new Error("The exam timer or revision changed. Keep your draft or load the saved answers.");
      const editable = fresh.paperPhases?.find(p => p.endsAt > now)?.editable;
      setChosen(rows.filter(r => r.localOnly && (r.flag || !fresh.paperPhases || editable?.includes(r.section))).map(r => r.key));
      setComparison(rows);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Couldn’t compare answers. Your draft is safe.");
    } finally { setComparing(false); }
  }

  async function reconcileAnswers() {
    const active = writer.current;
    if (!active?.blocked || comparing) return;
    setComparing(true);
    setComparison(undefined);
    try {
      const result = await active.reconcile(chosen, serverTime());
      if (writer.current !== active) return;
      if (result === "saved") reload();
      else setMessage("The exam changed again or a section closed. Compare again before saving. Your device answers are still here.");
    } catch {
      setMessage("Couldn’t confirm the save. Your device answers are still here. Compare again.");
    } finally { setComparing(false); }
  }

  const edit = (changes: Partial<AttemptSheet>) => {
    const active = writer.current;
    const now = serverTime();
    if (!active || active.blocked || submitting || !data || now >= Date.parse(data.expiresAt)) return;
    if (changes.selectedAnswers && data.paperPhases &&
        (!question || !data.paperPhases.find(({ endsAt }) => endsAt > now)?.editable.includes(question.section))) return;
    active.edit(changes);
    setMessage("");
    setSheet(active.sheet);
    if (pendingSync.current) clearTimeout(pendingSync.current);
    const deadline = phase?.endsAt ?? Date.parse(data?.expiresAt ?? "");
    if (deadline - now < 1500) void flush("save");
    else pendingSync.current = setTimeout(() => void flush("save"), 240);
  };

  const navigateTo = (index: number) => {
    if (!data || submitting || index < 0 || index >= data.questions.length) return;
    if (blocked) setSheet((local) => ({ ...local, currentQuestionIndex: index }));
    else edit({ currentQuestionIndex: index });
  };

  const selectAnswer = (val: number | string) => {
    if (!question || locked) return;
    const next = { ...(writer.current?.sheet.selectedAnswers ?? answers) };
    if (typeof val === "string" && !val.trim()) delete next[question.id];
    else next[question.id] = val;
    edit({ selectedAnswers: next });
  };

  const toggleFlag = () => {
    if (!question) return;
    const flags = writer.current?.sheet.reviewQuestionIds ?? reviewIds;
    edit({ reviewQuestionIds: flags.includes(question.id)
      ? flags.filter((id) => id !== question.id)
      : [...flags, question.id] });
  };

  // Route slugs are enough for a pending title, never for identifying a loaded attempt.
  const unit = data?.paper || data?.paperPhases || (question?.presentation &&
    Object.keys(question.presentation).some(key => !["number", "part", "optionPinyin"].includes(key)) || question?.presentation?.part)
    ? undefined : elementaryUnit(data ? data.exam.slug : slug);
  const english = unit && data && question ? checkpointEnglish(data.exam.slug, question) : undefined;
  const playQuestion = () => question && play({
    url: question.audioUrl,
    headers: question.audioUrl?.startsWith("/api/exam-media/") ? mediaAuth : undefined,
    text: question.question,
  });

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ExamPainting attempt />
      {unit ? <CheckpointHeader unit={unit} fullTitle={data?.exam.title}
        clock={displayClock !== null ? formatClock(displayClock) : undefined} /> : <StudioHeader
        transparent
        eyebrow={
          displayClock !== null
            ? `${phase?.name ?? question?.section ?? "EXAM"} · ${formatClock(displayClock)}`
            : "TIMED EXAM"
        }
        title={data?.exam.title ?? "Exam paper"}
        right={
          <Pressable accessibilityRole="button" accessibilityLabel="Question navigator" disabled={!question} onPress={() => setNavOpen(true)} style={styles.navigatorButton}>
            <Grid color={PAPER_THEME.ink} size={20} />
          </Pressable>
        }
      />}

      {!data && !isError ? (
        unit ? <CheckpointSkeleton /> : <ScreenSkeleton variant="exam" label="Loading exam paper" style={styles.content} />
      ) : !data || !question ? (
        <View style={styles.center}>
          <Text style={styles.muted}>Couldn’t load the exam paper.</Text>
          <Pressable onPress={reload} accessibilityRole="button"><Text style={styles.linkText}>Try again</Text></Pressable>
        </View>
      ) : (
        <ScrollView key={unit ? question.id : undefined} contentContainerStyle={unit
          ? [checkpointStyles.content, { paddingBottom: Math.max(bottom + SPACING.lg, SPACING.xxl) }] : styles.content}>
          {unit ? <CheckpointTools section={question.section} index={currentIdx} count={data.questions.length}
            openNavigator={() => setNavOpen(true)} allowPinyin={data.exam.allowPinyinToggle} showPinyin={showPinyin}
            allowEnglish={!!english} showEnglish={showEnglish} toggleEnglish={() => setShowEnglish(v => !v)}
            togglePinyin={() => setShowPinyin(v => !v)} toggleFlag={toggleFlag} flagged={reviewIds.includes(question.id)}
            disabled={submitting || blocked || expired} /> : <View style={styles.metaBar}>
            <Text style={styles.metaText}>
              Question {currentIdx + 1} of {data.questions.length}
            </Text>
            <View style={{ flexDirection: "row", gap: 10 }}>
              {data.exam.allowPinyinToggle ? (
                <Pressable onPress={() => setShowPinyin((v) => !v)}>
                  <Text style={styles.linkText}>
                    {showPinyin ? "Hide pinyin" : "Show pinyin"}
                  </Text>
                </Pressable>
              ) : null}
              <Pressable accessibilityRole="button" accessibilityLabel="Flag for review" accessibilityState={{ selected: reviewIds.includes(question.id) }} onPress={toggleFlag} disabled={submitting || blocked || expired}>
                <Flag
                  size={18}
                  color={
                    reviewIds.includes(question.id)
                      ? PAPER_THEME.vermilion[600]
                      : PAPER_THEME.subtle
                  }
                />
              </Pressable>
            </View>
          </View>}

          {storageError && <Text accessibilityLiveRegion="polite" style={styles.muted}>Device recovery is unavailable. Keep the exam open until your answers sync.</Text>}
          {!!message && <Text accessibilityLiveRegion="polite" style={styles.muted}>{message}</Text>}
          {sectionNotice && <Text accessibilityLiveRegion="polite" style={styles.muted}>Your last changes to a closed section arrived too late. The answers shown for that section are the ones that count.</Text>}
          {endedWithDraft ? (
            <View style={styles.card}>
              <Text accessibilityLiveRegion="assertive" style={styles.muted}>The exam ended before all answers on this device were confirmed. Your results contain the answers saved to your account.</Text>
              <Pressable accessibilityRole="button" onPress={() => router.replace(`/results/${attemptId}`)}><Text style={styles.linkText}>View results</Text></Pressable>
            </View>
          ) : blocked ? (
            <View style={styles.card}>
              <Text accessibilityLiveRegion="assertive" style={styles.muted}>
                Your saved exam changed. Sync is paused so neither copy is overwritten. Compare the two versions or load the saved one.
              </Text>
              <Pressable accessibilityRole="button" disabled={comparing} onPress={compareAnswers}>
                <Text style={styles.linkText}>{comparing ? "Checking…" : "Compare answers"}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={comparing} onPress={confirmLoadSavedAnswers}>
                <Text style={styles.linkText}>Load saved answers</Text>
              </Pressable>
            </View>
          ) : message && !submitting ? (
            <Pressable accessibilityRole="button" onPress={() => void flush(retryKind)}>
              <Text style={styles.linkText}>
                {retryKind === "submit" ? "Retry submission" : retryKind === "reading" ? "Retry starting reading" : "Retry sync"}
              </Text>
            </Pressable>
          ) : null}
          {!blocked && phase?.name === "TRANSFER" && <Pressable style={styles.secondaryBtn} accessibilityRole="button" disabled={submitting} onPress={() => setConfirmation("reading")}><Text style={styles.secondaryBtnText}>Start reading</Text></Pressable>}
          {unit ? <>
            {locked && <Text style={styles.muted}>Time is up. Answers are locked.</Text>}
            <CheckpointQuestion question={question} showPinyin={showPinyin} english={showEnglish ? english : undefined} selected={answers[question.id]}
              disabled={locked || submitting || blocked} onSelect={selectAnswer}
              onPlay={!expired && (question.audioUrl || question.section === "LISTENING") ? playQuestion : undefined} />
          </> : <View style={styles.card}>
            {locked && <Text style={styles.muted}>{expired ? "Time is up. Answers are locked." : "This section is closed for editing."}</Text>}
            {paperAudio && (
              <View style={styles.audioBar}>
                <Volume2 color={PAPER_THEME.vermilion[600]} size={18} />
                {audioState === "unavailable" ? (
                  <Pressable style={{ flex: 1 }} accessibilityRole="button" onPress={() => setAudioRetry((retry) => retry + 1)}>
                    <Text accessibilityLiveRegion="polite" style={styles.audioLabel}>Audio interrupted. Retry at the current exam time</Text>
                  </Pressable>
                ) : (
                  <Text accessibilityLiveRegion="polite" style={styles.audioLabel}>
                    {audioState === "playing" ? "Listening audio playing" : audioState === "ended" ? "Audio finished" : "Loading listening audio…"}
                  </Text>
                )}
              </View>
            )}
            {!expired && !data.paper && (question.audioUrl || question.section === "LISTENING") ? (
              <Pressable
                style={styles.audioBar}
                onPress={playQuestion}
              >
                <Volume2 color={PAPER_THEME.vermilion[600]} size={18} />
                <Text style={styles.audioLabel}>Play listening audio</Text>
              </Pressable>
            ) : null}

            <ExamQuestionContent question={question} showPinyin={showPinyin} mediaAuth={mediaAuth} />

            {question.presentation?.responseMode ? (
              <TextInput
                style={styles.textInput}
                placeholder="Type your Mandarin response…"
                placeholderTextColor={PAPER_THEME.subtle}
                multiline
                value={
                  typeof answers[question.id] === "string"
                    ? (answers[question.id] as string)
                    : ""
                }
                maxLength={2000}
                editable={!locked && !submitting && !blocked}
                onChangeText={(txt) => selectAnswer(txt)}
              />
            ) : (
              <View style={{ gap: 10 }}>
                {question.options.map((opt, idx) => {
                  const selected = answers[question.id] === idx;
                  const letter = String.fromCharCode(65 + idx);
                  return (
                    <Pressable
                      key={idx}
                      accessibilityRole="button"
                      accessibilityLabel={question.presentation?.optionRuby?.[idx]?.map(({ text }) => text).join("") || opt || `Option ${letter}`}
                      accessibilityState={{ selected }}
                      style={[
                        styles.optionBtn,
                        selected && styles.optionBtnSelected,
                      ]}
                      disabled={locked || submitting || blocked}
                      onPress={() => selectAnswer(idx)}
                    >
                      <Text style={styles.optionLetter}>{letter}</Text>
                      <View style={{ flex: 1 }}>
                        <ExamOptionContent question={question} index={idx} showPinyin={showPinyin} mediaAuth={mediaAuth} />
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>}

          <View style={unit ? [checkpointStyles.nav, large && checkpointStyles.navStack] : styles.navRow}>
            <Pressable
              style={unit ? ({ pressed }) => [styles.secondaryBtn, checkpointStyles.action, large && checkpointStyles.block,
                currentIdx === 0 && checkpointStyles.inactive, pressed && checkpointStyles.pressed] : styles.secondaryBtn}
              accessibilityRole="button" accessibilityState={{ disabled: currentIdx === 0 }}
              disabled={currentIdx === 0}
              onPress={() => navigateTo(currentIdx - 1)}
            >
              <Text style={styles.secondaryBtnText}>Previous</Text>
            </Pressable>
            {currentIdx < data.questions.length - 1 ? (
              <Pressable
                style={unit ? ({ pressed }) => [styles.primaryBtn, checkpointStyles.action, large && checkpointStyles.block,
                  pressed && checkpointStyles.pressed] : styles.primaryBtn}
                accessibilityRole="button"
                onPress={() => navigateTo(currentIdx + 1)}
              >
                <Text style={styles.primaryBtnText}>Next</Text>
              </Pressable>
            ) : (
              <Pressable
                style={unit ? ({ pressed }) => [styles.primaryBtn, checkpointStyles.action, checkpointStyles.submit,
                  large && checkpointStyles.block, (pressed || submitting || blocked || expired) && checkpointStyles.pressed]
                  : [styles.primaryBtn, { backgroundColor: PAPER_THEME.jade[500] }]}
                accessibilityRole="button"
                onPress={() => setConfirmation("submit")}
                disabled={submitting || blocked || expired}
              >
                <Text style={styles.primaryBtnText}>
                  {submitting ? "Submitting…" : "Submit exam"}
                </Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      )}

      <Modal visible={confirmation !== null} transparent onRequestClose={() => setConfirmation(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text accessibilityRole="header" style={styles.modalTitle}>{confirmation === "reading" ? "Start reading early?" : "Submit exam?"}</Text>
            <Text style={styles.muted}>{confirmation === "reading"
              ? "Your listening answers will be saved and locked. You’ll keep the full reading time, but any remaining review time will be skipped."
              : `${data?.questions.length ?? 0} questions · ${unanswered} unanswered · ${reviewIds.length} flagged. You cannot edit your answers after submission.`}</Text>
            <Pressable accessibilityRole="button" style={styles.dialogButton} onPress={() => setConfirmation(null)}>
              <Text style={styles.secondaryBtnText}>{confirmation === "reading" ? "Keep reviewing" : "Keep working"}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={styles.dialogButton} onPress={confirmAction}>
              <Text style={styles.linkText}>{confirmation === "reading" ? "Confirm start reading" : "Confirm submit"}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <Modal visible={!!comparison} transparent onRequestClose={() => setComparison(undefined)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text accessibilityRole="header" style={styles.modalTitle}>Compare answers</Text>
            <Text style={styles.muted}>Only selected changes will replace saved answers. Unselected changes will be discarded after a successful save.</Text>
            <ScrollView>
              {comparison?.length === 0 && <Text style={styles.muted}>No local answer or flag changes to apply. You can load the saved answers.</Text>}
              {comparison?.map(row => {
                const selected = chosen.includes(row.key);
                const locked = expired || !!(!row.flag && data?.paperPhases && !phase?.editable.includes(row.section));
                return <View key={row.key} style={styles.card}>
                  <Text style={styles.secondaryBtnText}>Question {row.id} · {row.flag ? "Flag" : "Answer"}</Text>
                  {row.base && <Text style={styles.muted}>Original: {row.base}</Text>}
                  <Text style={styles.muted}>Saved: {row.saved}</Text>
                  <Text style={styles.muted}>This device: {row.device}</Text>
                  {locked ? <Text style={styles.muted}>Closed section · saved answer kept</Text> :
                    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selected }}
                      accessibilityLabel={`Use this device${row.flag ? " flag" : ""} for question ${row.id}`}
                      style={styles.dialogButton}
                      onPress={() => setChosen(keys => keys.includes(row.key) ? keys.filter(k => k !== row.key) : [...keys, row.key])}>
                      <Text style={styles.linkText}>{selected ? "✓ Use this device" : "Keep saved · tap to use this device"}</Text>
                    </Pressable>}
                </View>;
              })}
            </ScrollView>
            <Pressable accessibilityRole="button" style={styles.dialogButton} onPress={() => setComparison(undefined)}><Text style={styles.secondaryBtnText}>Cancel</Text></Pressable>
            <Pressable accessibilityRole="button" style={styles.dialogButton} disabled={comparing || !chosen.length || expired} onPress={reconcileAnswers}>
              <Text style={styles.linkText}>Apply selected answers</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <Modal visible={navOpen} animationType={unit && reduced ? "none" : "slide"} transparent onRequestClose={() => setNavOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Question Navigator</Text>
            {unit && <Text style={styles.muted}>{data?.exam.title}</Text>}
            <ScrollView contentContainerStyle={styles.grid}>
              {(data?.questions ?? []).map((q, idx) => {
                const answered = answers[q.id] !== undefined;
                const flagged = reviewIds.includes(q.id);
                return (
                  <Pressable
                    key={q.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Question ${idx + 1}, ${answered ? "answered" : "unanswered"}${flagged ? ", flagged" : ""}`}
                    accessibilityState={{ selected: idx === currentIdx }}
                    style={[
                      styles.gridCell,
                      unit && checkpointStyles.gridCell,
                      answered && styles.gridCellAnswered,
                      flagged && styles.gridCellFlagged,
                    ]}
                    onPress={() => {
                      navigateTo(idx);
                      setNavOpen(false);
                    }}
                  >
                    <Text style={styles.gridCellText}>{idx + 1}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Pressable
              style={unit ? checkpointStyles.close : styles.dialogButton}
              accessibilityRole="button"
              onPress={() => setNavOpen(false)}
            >
              <Text style={styles.secondaryBtnText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  navigatorButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  content: { padding: SPACING.xl, gap: SPACING.lg, paddingBottom: 48 },
  metaBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  metaText: { fontFamily: FONTS.mono, fontSize: 12, color: PAPER_THEME.muted },
  linkText: { fontFamily: FONTS.monoBold, fontSize: 11, color: PAPER_THEME.vermilion[600] },
  card: {
    backgroundColor: PAPER_THEME.cardSolid,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: PAPER_THEME.border,
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  audioBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: PAPER_THEME.vermilion[50],
    borderRadius: RADII.pill,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  audioLabel: { fontFamily: FONTS.monoBold, fontSize: 12, color: PAPER_THEME.vermilion[700] },
  textInput: {
    minHeight: 110,
    backgroundColor: PAPER_THEME.bg,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: PAPER_THEME.borderStrong,
    padding: SPACING.md,
    fontFamily: FONTS.outfit,
    fontSize: 15,
    color: PAPER_THEME.ink,
    textAlignVertical: "top",
  },
  optionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: SPACING.md,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    borderColor: PAPER_THEME.border,
    backgroundColor: PAPER_THEME.bg,
  },
  optionBtnSelected: {
    borderColor: PAPER_THEME.vermilion[500],
    backgroundColor: PAPER_THEME.vermilion[50],
  },
  optionLetter: { fontFamily: FONTS.monoBold, fontSize: 13, color: PAPER_THEME.vermilion[600] },
  navRow: { flexDirection: "row", gap: SPACING.md },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: PAPER_THEME.borderStrong,
    backgroundColor: PAPER_THEME.card,
    alignItems: "center",
  },
  secondaryBtnText: { fontFamily: FONTS.outfitSemiBold, fontSize: 14, color: PAPER_THEME.ink },
  primaryBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: RADII.pill,
    backgroundColor: PAPER_THEME.vermilion[500],
    alignItems: "center",
  },
  primaryBtnText: { fontFamily: FONTS.outfitSemiBold, fontSize: 14, color: "#fff" },
  muted: { fontFamily: FONTS.outfit, fontSize: 14, color: PAPER_THEME.muted },
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  modalSheet: {
    maxHeight: "90%",
    backgroundColor: PAPER_THEME.bg,
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    padding: SPACING.xl,
    gap: SPACING.lg,
  },
  dialogButton: { minHeight: 44, justifyContent: "center", alignItems: "center" },
  modalTitle: { fontFamily: FONTS.serif, fontSize: 26, color: PAPER_THEME.ink },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  gridCell: {
    width: 42,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: PAPER_THEME.borderStrong,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: PAPER_THEME.cardSolid,
  },
  gridCellAnswered: { backgroundColor: PAPER_THEME.jade[100], borderColor: PAPER_THEME.jade[500] },
  gridCellFlagged: { borderColor: PAPER_THEME.vermilion[600], borderWidth: 2 },
  gridCellText: { fontFamily: FONTS.monoBold, fontSize: 12, color: PAPER_THEME.ink },
});
