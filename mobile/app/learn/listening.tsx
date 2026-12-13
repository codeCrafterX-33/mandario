import { withLearningAccess } from "@/auth/withLearningAccess";
import React, { useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useIsFocused } from "@react-navigation/native";
import { Image } from "expo-image";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp, LinearTransition, useReducedMotion } from "react-native-reanimated";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { chooseListeningDraft, type ListeningDraft } from "@/features/listening/draft";
import { listeningMeter } from "@/features/listening/playback";
import { LocalRecorder } from "@/features/listening/LocalRecorder";
import { updateSavedWord } from "@/features/vocabulary/savedWords";
import { apiFetch, assetUrl } from "@/api/client";
import type { ListeningAssistance, ListeningCoverage, ListeningSpeaking, ListeningWord, MobileListeningResponse } from "@/api/types";
import { useMandarioAuth } from "@/auth/AuthProvider";
import { useMandarioAudio } from "@/audio/useMandarioAudio";
import { StudioHeader } from "@/components/StudioHeader";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { LaoshiMessage } from "@/components/LaoshiMessage";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

type Episode = MobileListeningResponse["episodes"][number];
type Attempt = MobileListeningResponse["attempts"][number];
type SavedCheck = Pick<Attempt, "id" | "firstAnswers" | "listeningMeta" | "measurementVersion" | "independentScore">;
type Stage = "Listen" | "Listening check" | "Guided Review" | "Speaking";
const stages: Stage[] = ["Listen", "Listening check", "Guided Review", "Speaking"];
const layers = ["Speaker turns", "Chinese", "Pinyin", "Translation"];
const emptySpeaking = (): ListeningSpeaking => ({ shadowedLines: [], recordedLines: [], peekedLines: [], completedRoles: [] });
const toneColors = ["", "#c0392b", "#b76312", "#257447", "#2854a8", "#766456"];
const emptyCoverage = (): ListeningCoverage => ({ playedRatio: 0, normalRatio: 0, skippedAudio: false, repeated: false, assistedBeforeCheck: false, checkStarted: false });
const emptyAssistance = (): ListeningAssistance => ({ slowModeUsed: false, maxTranscriptLayer: 0, replayEvents: [], correctedQuestions: [] });

function resultLabel(check: SavedCheck) {
  if (check.measurementVersion !== 1) return "Earlier check · listening conditions not recorded";
  if (check.listeningMeta?.repeated) return "Repeat listening practice";
  return typeof check.independentScore === "number" ? "Independent listening check" : "Assisted or skipped listening check";
}

export default withLearningAccess(ListeningStudioScreen);

function ListeningStudioScreen() {
  const { track, episode } = useLocalSearchParams<{ track?: string; episode?: string }>();
  const { userId, getToken, isSignedIn } = useMandarioAuth();
  const [selection, setSelection] = useState<{ track: string; id?: string }>();
  const [expanded, setExpanded] = useState(true);
  const [recording, setRecording] = useState(false);
  const reduced = useReducedMotion();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["mobile-listening", userId],
    queryFn: async () => apiFetch<MobileListeningResponse>("/api/mobile/listening", { token: await getToken() }),
  });
  const episodes = data?.episodes ?? [];
  const tracks = [...new Set(episodes.map((item) => item.trackId))];
  const requestedTrack = selection?.track ?? track;
  const activeTrack = tracks.find((item) => item === requestedTrack) ?? tracks[0];
  const visible = episodes.filter((item) => item.trackId === activeTrack);
  const active = visible.find((item) => item.id === selection?.id)
    ?? (!selection && typeof episode === "string" && /^\d+$/.test(episode) ? visible[Number(episode) - 1] : undefined)
    ?? visible[0];
  const attempt = data?.attempts.find((item) => item.episodeId === active?.id && item.contentVersion === active?.contentVersion);
  return (
    <View style={styles.root}>
      <StudioHeader eyebrow="MANDARIN COMPREHENSION" title="Listening Lab" />
      <ScrollView contentContainerStyle={styles.content}>
        {tracks.length > 0 && <View style={styles.controls}>
          {tracks.map((id) => <Control key={id} label={id.replace("hsk-", "HSK ")} selected={id === activeTrack} disabled={recording} onPress={() => setSelection({ track: id })} />)}
        </View>}
        {active && (
          <>
            <View style={styles.scene}>
              {!!active.imageUrl && <Image source={{ uri: assetUrl(active.imageUrl) }} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={active.imagePosition === "right top" ? "top" : "center"} />}
              <View style={styles.sceneCopy}>
                <Text style={styles.sceneTag}>{active.trackId.replace("hsk-", "HSK ")} · LISTENING LAB</Text>
                <Text accessibilityRole="header" style={styles.sceneTitle}>{active.title}</Text>
                <Text style={styles.sceneLabel}>{active.lessonLabel ?? active.setting}</Text>
              </View>
            </View>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded }} style={styles.disclosure} onPress={() => setExpanded(!expanded)}>
              <Text style={styles.controlText}>{expanded ? "Hide episodes" : "Show episodes"}</Text>
            </Pressable>
            {expanded && <Animated.View entering={reduced ? undefined : FadeInUp.duration(320)} exiting={reduced ? undefined : FadeOutUp.duration(240)}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.controls}>
                {visible.map((item, index) => (
                  <Control key={item.id} label={`${index + 1}. ${item.title}${data?.attempts.some((attempt) => attempt.episodeId === item.id && attempt.contentVersion === item.contentVersion && attempt.completedAt) ? " ✓" : ""}`}
                    selected={active.id === item.id} disabled={recording} onPress={() => setSelection({ track: item.trackId, id: item.id })} />
                ))}
              </ScrollView>
            </Animated.View>}
            <Animated.View layout={reduced ? undefined : LinearTransition.duration(320)}>
              <EpisodePractice key={`${userId ?? "guest"}:${active.id}:${active.contentVersion}`} episode={active} initial={attempt}
                recording={recording} setRecording={setRecording} />
            </Animated.View>
          </>
        )}
        {!active && (isPending ? (
          <ScreenSkeleton variant="listening" label="Loading listening episodes" />
        ) : (
          <Text style={styles.muted}>{isError ? isSignedIn ? "Couldn’t load the listening lab." : "Sign in to open the listening lab." : "No listening episodes available yet."}</Text>
        ))}
        {isError && isSignedIn && <Control label="Try again" onPress={() => void refetch()} />}
      </ScrollView>
    </View>
  );
}

function EpisodePractice({ episode, initial: cached, recording, setRecording }: {
  episode: Episode; initial?: Attempt; recording: boolean; setRecording: (recording: boolean) => void;
}) {
  const client = useQueryClient();
  const [initial] = useState(cached);
  const router = useRouter();
  const { isSignedIn, userId, getToken } = useMandarioAuth();
  const focused = useIsFocused();
  const { play, stop, isPlaying } = useMandarioAudio();
  const [stage, setStage] = useState<Stage>(initial?.firstAnswers?.length || initial?.listeningMeta?.checkStarted ? "Listening check" : "Listen");
  const [useTones, setUseTones] = useState(true);
  const [speaking, setSpeaking] = useState(initial?.speakingMeta ?? emptySpeaking);
  const speakingRef = useRef(speaking);
  const [layer, setLayer] = useState(1);
  const [rate, setRate] = useState(1);
  const [freeResponse, setFreeResponse] = useState(false);
  const [timed, setTimed] = useState(false);
  const roleRequest = useRef(0);
  const [reviewChoices, setReviewChoices] = useState<Record<number, number>>({});
  const [word, setWord] = useState<{ line: number; value: ListeningWord }>();
  const [activeLine, setActiveLine] = useState<number>();
  const loop = useRef(false);
  const [looping, setLooping] = useState(false);
  const [role, setRole] = useState<string>();
  const [cue, setCue] = useState<number>();
  const [showCue, setShowCue] = useState(false);
  const [echoLine, setEchoLine] = useState(0);
  const [roleFinished, setRoleFinished] = useState(false);
  const [answers, setAnswers] = useState(initial?.firstAnswers?.slice(0, initial.nextQuestion) ?? []);
  const [attemptId, setAttemptId] = useState(() => initial?.id ?? randomUUID());
  const [confirmed, setConfirmed] = useState<SavedCheck | undefined>(initial?.completedAt ? initial : undefined);
  const [choice, setChoice] = useState<number>();
  const [save, setSave] = useState<"loading" | "saving" | "failed" | "idle">(userId ? "loading" : "idle");
  const [coveragePercent, setCoveragePercent] = useState(() => Math.floor(100 * (initial?.listeningMeta?.playedRatio ?? 0)));
  const meter = useRef(listeningMeter());
  const measurement = useRef({
    measured: !initial || initial.measurementVersion === 1,
    coverage: initial?.listeningMeta ? { ...initial.listeningMeta } : emptyCoverage(),
    assistance: initial?.assistanceMeta ? { ...initial.assistanceMeta } : emptyAssistance(),
  });
  const latestWrite = useRef(Promise.resolve());
  const alive = useRef(true);
  const key = userId ? `mandario:listening:${userId}:${episode.id}:${episode.contentVersion}` : null;
  const lines = episode.transcript ?? [];
  const challenge = episode.speakingChallenge;
  const cueLine = challenge && lines[challenge.cue];
  const exampleLine = challenge && lines[challenge.example];
  const roles = Array.from(new Set(lines.flatMap((line) => line.speaker ? [line.speaker] : [])));
  const finished = answers.length >= episode.questions.length;
  const started = measurement.current.coverage.checkStarted || answers.length > 0;
  const current = episode.questions[answers.length];
  const modelText = lines.map(({ zh }) => zh).join(" ");

  useEffect(() => {
    alive.current = true;
    if (key) {
      void AsyncStorage.getItem(key).then((raw) => {
        if (!raw || !alive.current) return;
        const local = chooseListeningDraft(JSON.parse(raw), initial ? {
          id: initial.id, answers: initial.firstAnswers, updatedAt: initial.updatedAt,
        } : null, episode.questions.map((question) => question.options.length), episode.transcript?.map(({ speaker }) => speaker));
        if (local) {
          setAttemptId(local.id);
          setAnswers(local.answers);
          measurement.current = local;
          if (local.speaking) { speakingRef.current = local.speaking; setSpeaking(local.speaking); }
          setCoveragePercent(Math.floor(100 * local.coverage.playedRatio));
          setStage(local.answers.length || local.coverage.checkStarted ? "Listening check" : local.speaking ? "Speaking" : "Listen");
          setSave("failed");
        }
      }).catch(() => {}).finally(() => {
        if (alive.current) setSave((state) => state === "loading" ? "idle" : state);
      });
    }
    return () => { alive.current = false; };
  }, [key, initial, episode.questions, episode.transcript]);

  useEffect(() => {
    const pause = () => {
      roleRequest.current++;
      meter.current.stop();
      loop.current = false; setLooping(false); setActiveLine(undefined);
      setRole(undefined); setCue(undefined); setRoleFinished(false); stop();
    };
    if (!focused) pause();
    const listener = AppState.addEventListener("change", state => { if (state !== "active") pause(); });
    return () => listener.remove();
  }, [focused, stop]);

  function assist(transcriptLayer = 0) {
    const { coverage, assistance } = measurement.current;
    // Entry freezes coverage; using assistance before finishing still counts.
    if (!finished) coverage.assistedBeforeCheck = true;
    assistance.maxTranscriptLayer = Math.max(transcriptLayer, assistance.maxTranscriptLayer);
    void persist(answers);
  }

  function switchStage(next: Stage) {
    if (save === "loading" || recording) return;
    if (next === "Listening check" && !measurement.current.coverage.checkStarted && !answers.length) return;
    loop.current = false; setLooping(false); setActiveLine(undefined); setWord(undefined);
    meter.current.stop();
    stop();
    roleRequest.current++;
    setRole(undefined); setCue(undefined); setRoleFinished(false); setFreeResponse(false);
    if (next === "Guided Review" || next === "Speaking") assist(next === "Speaking" ? 3 : layer);
    setStage(next);
  }

  async function persist(next: number[]) {
    if (!isSignedIn || !key) return;
    setSave("saving");
    const snapshot: ListeningDraft = { id: attemptId, answers: next, time: Date.now(), speaking: speakingRef.current, ...structuredSnapshot() };
    const write = latestWrite.current.catch(() => {}).then(() => AsyncStorage.setItem(key, JSON.stringify(snapshot)));
    latestWrite.current = write;
    try {
      await write.catch(() => {});
      const token = await getToken();
      if (!token) throw new Error("No session");
      const receipt = await apiFetch<{ saved: boolean; attempt?: Omit<Attempt, "episodeId" | "contentVersion"> }>("/api/learn/listening", { method: "POST", token, body: {
        attemptId, episodeId: episode.id, contentVersion: episode.contentVersion,
        firstAnswers: next, nextQuestion: next.length, assistanceMeta: snapshot.assistance, speakingMeta: snapshot.speaking,
        ...(snapshot.measured ? { measurementVersion: 1, listeningMeta: snapshot.coverage } : {}),
      } });
      const saved = receipt?.attempt;
      if (receipt?.saved !== true || saved?.id !== attemptId || !Array.isArray(saved.firstAnswers) ||
          next.some((answer, index) => saved.firstAnswers[index] !== answer)) {
        throw new Error("Listening progress was not confirmed");
      }
      if (latestWrite.current === write) {
        const attempt = { ...saved, episodeId: episode.id, contentVersion: episode.contentVersion };
        client.setQueryData<MobileListeningResponse>(["mobile-listening", userId], (existing) => {
          if (!existing) return existing;
          const matches = (item: Attempt) => item.episodeId === episode.id && item.contentVersion === episode.contentVersion;
          const previous = existing.attempts.find(matches);
          if (previous && ((previous.updatedAt && attempt.updatedAt && previous.updatedAt > attempt.updatedAt) ||
              (previous.id === attempt.id && previous.nextQuestion > attempt.nextQuestion))) return existing;
          return { ...existing, attempts: [attempt, ...existing.attempts.filter(item => item.id !== attempt.id)] };
        });
        await AsyncStorage.removeItem(key).catch(() => {});
      }
      if (alive.current && latestWrite.current === write) {
        if (next.length === episode.questions.length) setConfirmed(saved);
        setSave("idle");
      }
    } catch {
      if (alive.current && latestWrite.current === write) setSave("failed");
    }
  }

  function structuredSnapshot() {
    const { measured, coverage, assistance } = measurement.current;
    return { measured, coverage: { ...coverage }, assistance: { ...assistance, replayEvents: [...assistance.replayEvents], correctedQuestions: [...assistance.correctedQuestions] } };
  }

  function playEpisode() {
    if (isPlaying) { meter.current.stop(); stop(); return; }
    const sample = meter.current.start(rate);
    play({ url: episode.audioUrl, text: modelText, rate, onProgress: (position, duration) => {
      const { coverage } = measurement.current;
      if (coverage.checkStarted || answers.length) return;
      const observed = sample(position, duration);
      if (!observed) return;
      coverage.playedRatio = Math.max(coverage.playedRatio, observed.playedRatio);
      coverage.normalRatio = Math.max(coverage.normalRatio, observed.normalRatio);
      setCoveragePercent(Math.floor(100 * coverage.playedRatio));
    } });
  }

  function beginCheck(skip: boolean) {
    const { coverage } = measurement.current;
    if (started || coverage.checkStarted || save !== "idle" || (!skip && coverage.playedRatio < .8)) return;
    coverage.checkStarted = true;
    coverage.skippedAudio ||= skip;
    switchStage("Listening check");
    void persist(answers);
  }

  function confirmAnswer() {
    if (!started || choice === undefined || save !== "idle") return;
    const { coverage, assistance } = measurement.current;
    // Earlier clients could save review activity between answers without setting the flag.
    if (assistance.maxTranscriptLayer > 0 || assistance.slowModeUsed || assistance.replayEvents.length ||
        Object.values(speakingRef.current).some(entries => entries.length > 0)) {
      coverage.assistedBeforeCheck = true;
    }
    const next = [...answers, choice];
    setAnswers(next); setChoice(undefined); void persist(next);
  }

  function replay(index: number) {
    const line = lines[index];
    if (!line) return;
    const events = measurement.current.assistance.replayEvents;
    if (events.length < 500) measurement.current.assistance.replayEvents = [...events, randomUUID()];
    assist();
    if (stage === "Guided Review") setActiveLine(index);
    function playLine() {
      play({ url: line.audioUrl, text: line.zh, rate, onFinished: () => {
        if (loop.current) playLine();
      } });
    }
    playLine();
  }

  function markSpeaking<K extends keyof ListeningSpeaking>(field: K, value: ListeningSpeaking[K][number]) {
    const previous = speakingRef.current;
    const entries: Array<number | string> = previous[field];
    if (entries.includes(value)) return;
    speakingRef.current = { ...previous, [field]: [...entries, value] };
    setSpeaking(speakingRef.current);
    void persist(answers);
  }

  function playPartnerTurns(speaker: string, position: number) {
    const generation = ++roleRequest.current;
    const next = lines.findIndex((line, index) => index >= position && line.speaker === speaker);
    setCue(undefined);
    setShowCue(false);
    function advance(index: number) {
      if (generation !== roleRequest.current || !alive.current) return;
      if (index === next) {
        setCue(index);
        return;
      }
      const line = lines[index];
      if (!line) {
        setRoleFinished(true);
        markSpeaking("completedRoles", speaker);
        return;
      }
      play({ url: line.audioUrl, text: line.zh, rate, onFinished: () => advance(index + 1) });
    }
    advance(position);
  }

  function chineseLine(index: number) {
    const line = lines[index];
    return <Text style={styles.zh}>{line.tokens?.map(({ text, word: token }, position) =>
      token ? <Text key={position} accessibilityRole="button" style={{ textDecorationLine: "underline" }}
        onPress={() => setWord({ line: index, value: token })}>{text}</Text> : text,
    ) ?? line.zh}</Text>;
  }

  function chooseSpeakingMode(challengeMode: boolean) {
    roleRequest.current++;
    stop(); setRole(undefined); setCue(undefined); setRoleFinished(false);
    setFreeResponse(challengeMode); setShowCue(false); setWord(undefined);
  }

  return (
    <View style={styles.card}>
      <View style={styles.controls}>
        {stages.map((item) => <Control key={item} label={item} selected={stage === item}
          disabled={recording || save === "loading" || (item === "Listening check" && !started)} onPress={() => switchStage(item)} />)}
      </View>
      {stage === "Listen" && (
        <>
          <Text style={styles.title}>Listen to the scene</Text>
          {!started && <LaoshiMessage message={`Listen to the conversation, then answer ${episode.questions.length} questions. Answer every question before checking clues.`} />}
          {!!episode.setting && <Text style={styles.body}>{episode.setting}</Text>}
          <View style={styles.controls}>
            <Control label={isPlaying ? "Stop episode" : "Play episode"} selected disabled={save === "loading"} onPress={playEpisode} />
            <Control label="Normal speed" selected={rate === 1} onPress={() => { stop(); setRate(1); }} />
            <Control label="Slow speed" selected={rate === 0.75} disabled={save === "loading"} onPress={() => { stop(); measurement.current.assistance.slowModeUsed = true; assist(); setRate(0.75); }} />
          </View>
          {!!episode.audioUrl && <View accessibilityRole="progressbar" accessibilityLabel="Conversation playback coverage"
            accessibilityValue={{ min: 0, max: 100, now: coveragePercent }}>
            <Text style={styles.muted}>{coveragePercent}% listened</Text>
            <View style={styles.track}><View style={[styles.fill, { width: `${coveragePercent}%` }]} /></View>
          </View>}
          {episode.preListen?.map((item) => <Text key={item.chinese} style={styles.body}>{item.chinese} · {item.pinyin} · {item.english}</Text>)}
          {started ? <Control label="Return to listening check" onPress={() => switchStage("Listening check")} /> : <>
            <Text style={styles.body}>Listen to at least 80% before starting. Skipping counts as assisted practice.</Text>
            <Control label="Start listening check" selected disabled={save !== "idle" || coveragePercent < 80} onPress={() => beginCheck(false)} />
            <Control label="Skip to questions" disabled={save !== "idle"} onPress={() => beginCheck(true)} />
          </>}
          {save === "failed" && <Control label="Couldn’t save progress. Try again" onPress={() => void persist(answers)} />}
        </>
      )}
      {stage === "Listening check" && started && (
        <>
          {finished ? (
            <>
              <Text style={styles.title}>{episode.questions.filter((q, index) => answers[index] === q.answer).length} / {episode.questions.length} correct</Text>
              <LaoshiMessage celebrate message="Episode complete! Review your answers and transcript or practise speaking the scene." />
              {confirmed?.id === attemptId && <Text accessibilityLiveRegion="polite" style={styles.muted}>{resultLabel(confirmed)}</Text>}
              <Control label="Open Guided Review" onPress={() => switchStage("Guided Review")} />
              <Control label="Go to Speaking Studio" onPress={() => switchStage("Speaking")} />
              <Control label="Practise again" disabled={save !== "idle"} onPress={() => {
                meter.current.stop(); meter.current = listeningMeter();
                measurement.current = { measured: true, coverage: { ...emptyCoverage(), repeated: true }, assistance: emptyAssistance() };
                speakingRef.current = emptySpeaking(); setSpeaking(speakingRef.current);
                setConfirmed(undefined); setRate(1); setLayer(1);
                setReviewChoices({}); setCoveragePercent(0); setAttemptId(randomUUID()); setAnswers([]); setChoice(undefined); setStage("Listen");
              }} />
            </>
          ) : current && (
            <>
              <Text style={styles.muted}>Question {answers.length + 1} of {episode.questions.length}</Text>
              <Text style={styles.title}>{current.prompt}</Text>
              {current.options.map((option, index) => <Control key={index} label={option} selected={choice === index} onPress={() => setChoice(index)} />)}
              <Control label="Confirm answer" disabled={choice === undefined || save !== "idle"} onPress={confirmAnswer} />
              <Text style={styles.muted}>Your first answer is saved when you continue. Feedback appears after the final question.</Text>
            </>
          )}
          {save === "saving" && <Text style={styles.muted}>Saving progress…</Text>}
          {save === "failed" && <Control label="Couldn’t save progress. Try again" onPress={() => void persist(answers)} />}
        </>
      )}
      {stage === "Guided Review" && (
        <>
          <Text style={styles.title}>Guided Review</Text>
          <LaoshiMessage message={finished ? "Replay the clues and practise missed questions. Your first answers stay on record." :
            "You can explore the transcript now. Your listening check will count as assisted practice."} />
          {finished && episode.questions.map((question, index) => {
            const correct = answers[index] === question.answer;
            const repaired = measurement.current.assistance.correctedQuestions.includes(index);
            const choice = reviewChoices[index];
            return (
              <View key={index} style={styles.line}>
                <Text style={styles.body}>{index + 1}. {question.prompt}</Text>
                <Text style={styles.muted}>Your first answer: {question.options[answers[index]]}</Text>
                <Text style={styles.muted}>{question.cue}</Text>
                {question.line !== undefined && <Control label="Hear the clue" onPress={() => replay(question.line!)} />}
                {correct || repaired ? (
                  <Text accessibilityLiveRegion="polite" style={styles.body}>{correct ? "Correct on the first try" : "Corrected in review"} · {question.options[question.answer]}</Text>
                ) : (
                  <>
                    <View style={styles.controls}>{question.options.map((option, value) => (
                      <Control key={value} label={option} selected={choice === value} disabled={save !== "idle"} onPress={() => {
                        setReviewChoices((previous) => ({ ...previous, [index]: value }));
                        if (value === question.answer) {
                          measurement.current.assistance.correctedQuestions = [...measurement.current.assistance.correctedQuestions, index];
                          void persist(answers);
                        }
                      }} />
                    ))}</View>
                    {choice !== undefined && <Text accessibilityLiveRegion="polite" style={styles.muted}>Replay the clue and try again.</Text>}
                  </>
                )}
              </View>
            );
          })}
          {save === "failed" && <Control label="Couldn’t save progress. Try again" onPress={() => void persist(answers)} />}
          <View style={styles.controls}>{layers.map((label, index) => <Control key={label} label={label} selected={layer === index} onPress={() => { setLayer(index); assist(index); }} />)}</View>
          {layer >= 2 && <Control label="Tone colors" selected={useTones} onPress={() => setUseTones(!useTones)} />}
          {activeLine !== undefined && (
            <View style={styles.controls}>
              <Control label="Previous line" disabled={activeLine === 0} onPress={() => replay(activeLine - 1)} />
              <Control label="Next line" disabled={activeLine === lines.length - 1} onPress={() => replay(activeLine + 1)} />
              <Control label="Loop line" selected={looping} onPress={() => {
                loop.current = !loop.current;
                setLooping(loop.current);
                if (loop.current && !isPlaying) replay(activeLine);
              }} />
              <Control label="Close line controls" onPress={() => {
                stop(); loop.current = false; setLooping(false); setActiveLine(undefined);
              }} />
            </View>
          )}
          {lines.map((line, index) => (
            <View key={index} style={styles.line}>
              <Text style={styles.muted}>{line.speaker}</Text>
              {layer >= 1 && chineseLine(index)}
              {layer >= 2 && <TonePinyin line={line} colored={useTones} />}
              {layer >= 3 && <Text style={styles.body}>{line.en}</Text>}
              {word?.line === index && <WordInspector key={word.value.hanzi} word={word.value} onClose={() => setWord(undefined)} />}
              <Control label={`Replay line ${index + 1}`} onPress={() => replay(index)} />
            </View>
          ))}
        </>
      )}
      {stage === "Speaking" && (
        <>
          <Text style={styles.title}>Speaking Studio</Text>
          <LaoshiMessage message="Repeat a line, take a role in the conversation, or record an answer in your own words." />
          <Text accessibilityLiveRegion="polite" style={styles.muted}>{speaking.shadowedLines.length} practised aloud · {speaking.recordedLines.length} recorded · {speaking.completedRoles.length} roles completed</Text>
          <View style={styles.controls}>
            <Control label="Practise one line" selected={!role && !freeResponse} disabled={recording} onPress={() => chooseSpeakingMode(false)} />
            {!!cueLine && !!exampleLine && <Control label="Speaking challenge" selected={freeResponse} disabled={recording}
              onPress={() => chooseSpeakingMode(true)} />}
          </View>
          {save === "failed" && <Control label="Retry saving practice" onPress={() => void persist(answers)} />}
          {freeResponse && challenge && cueLine && exampleLine ? <View style={styles.line}>
            <Text style={styles.body}>{challenge.task}</Text>
            {chineseLine(challenge.cue)}
            <View style={styles.controls}>
              <Control label={isPlaying ? "Pause" : `Hear ${cueLine.speaker ?? "speaker"}`} disabled={recording}
                onPress={() => isPlaying ? stop() : play({ url: cueLine.audioUrl, text: cueLine.zh, rate })} />
              <Control label={showCue ? "Hide the meaning" : "Show the meaning"} onPress={() => setShowCue(!showCue)} />
            </View>
            {showCue && <Text style={styles.body}>{cueLine.en}</Text>}
            <LocalRecorder key="challenge" onRecordingChange={setRecording} rate={rate}
              modelUrl={exampleLine.audioUrl} modelText={exampleLine.zh}
              onRecorded={() => markSpeaking("recordedLines", challenge.example)} />
          </View> : <>
            {!role && lines[echoLine] && <View style={styles.line}>
              <Text style={styles.muted}>Line {echoLine + 1} of {lines.length} · {lines[echoLine].speaker}</Text>
              {chineseLine(echoLine)}
              <TonePinyin line={lines[echoLine]} colored={useTones} />
              <View style={styles.controls}>
                <Control label="Previous practice line" disabled={recording || echoLine === 0} onPress={() => { setWord(undefined); setEchoLine(echoLine - 1); }} />
                <Control label="Next practice line" disabled={recording || echoLine >= lines.length - 1} onPress={() => { setWord(undefined); setEchoLine(echoLine + 1); }} />
                <Control label="I practised this line aloud" disabled={recording} onPress={() => markSpeaking("shadowedLines", echoLine)} />
              </View>
            </View>}
            {roles.length > 0 && <>
              <Text accessibilityRole="header" style={styles.body}>Role-play · Choose your role</Text>
              <Control label="Show a response timer" selected={timed} disabled={recording} onPress={() => setTimed(!timed)} />
              <View style={styles.controls}>{roles.map((speaker) => <Control key={speaker} label={speaker} selected={role === speaker} disabled={recording} onPress={() => {
                stop(); setWord(undefined); setRole(speaker); setRoleFinished(false); playPartnerTurns(speaker, 0);
              }} />)}</View>
            </>}
            {role && roleFinished && <Text accessibilityLiveRegion="polite" style={styles.body}>You reached the end of the scene. Choose a speaker to practise again.</Text>}
            {role && isPlaying && cue === undefined && <Control label="Stop role practice" onPress={() => chooseSpeakingMode(false)} />}
            {role && cue !== undefined && lines[cue] && (
              <View style={styles.line}>
                <Text accessibilityLiveRegion="polite" style={styles.body}>Your turn as {role}</Text>
                <Text style={styles.body}>{episode.intentCues?.[cue] || lines[cue].en}</Text>
                {timed && !!lines[cue].audioUrl && <ResponseTimer key={`${roleRequest.current}-${cue}`} url={lines[cue].audioUrl} rate={rate} />}
                {showCue && <>
                  {chineseLine(cue)}
                  <TonePinyin line={lines[cue]} colored={useTones} />
                </>}
                <View style={styles.controls}>
                  <Control label="Show my line" selected={showCue} disabled={recording} onPress={() => { if (!showCue) markSpeaking("peekedLines", cue); setShowCue(!showCue); }} />
                  <Control label="Continue the scene" disabled={recording} onPress={() => {
                    stop(); setWord(undefined); playPartnerTurns(role, cue + 1);
                  }} />
                </View>
              </View>
            )}
            {(!role || cue !== undefined) && lines[cue ?? echoLine] && (
              <LocalRecorder key={role ? `role-${cue}` : `echo-${echoLine}`} onRecordingChange={setRecording} rate={rate}
                modelUrl={lines[cue ?? echoLine].audioUrl} modelText={lines[cue ?? echoLine].zh}
                onRecorded={() => markSpeaking("recordedLines", cue ?? echoLine)} />
            )}
          </>}
          {word && <WordInspector key={word.value.hanzi} word={word.value} onClose={() => setWord(undefined)} />}
        </>
      )}
      {!!episode.prerequisite && <Control label="Practise the lesson vocabulary →" disabled={recording} onPress={() => router.push({ pathname: "/learn/[slug]", params: { slug: episode.prerequisite } })} />}
    </View>
  );
}

// Load metadata only while a timed learner turn is visible. Never play the
// answer or advance the turn when the countdown expires.
function ResponseTimer({ url, rate }: { url: string; rate: number }) {
  const player = useAudioPlayer(assetUrl(url));
  const { duration } = useAudioPlayerStatus(player);
  const [remaining, setRemaining] = useState<number>();
  useEffect(() => {
    if (!Number.isFinite(duration) || duration <= 0) return;
    let seconds = Math.max(3, Math.ceil(duration / rate * 1.3));
    setRemaining(seconds);
    const timer = setInterval(() => {
      setRemaining(--seconds);
      if (seconds === 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [duration, rate]);
  return <Text style={styles.muted}>{remaining ? `${remaining}s · ` : ""}Take your time. Continue when you’re ready.</Text>;
}

function TonePinyin({ line, colored }: { line: NonNullable<Episode["transcript"]>[number]; colored: boolean }) {
  return <Text style={styles.pinyin}>{colored && line.ruby ? line.ruby.filter((segment) => segment.pinyin).map((segment, index) => (
    <Text key={index} style={{ color: toneColors[segment.tone ?? 0] || undefined }}>{segment.pinyin} </Text>
  )) : line.pinyin}</Text>;
}

function WordInspector({ word, onClose }: { word: ListeningWord; onClose: () => void }) {
  const { getToken } = useMandarioAuth();
  const client = useQueryClient();
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "failed">("idle");

  async function saveWord() {
    setStatus("saving");
    try {
      await updateSavedWord(client, apiFetch, await getToken(), "save", word);
      setStatus("saved");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <View style={styles.line}>
      <Text accessibilityRole="header" style={styles.zh}>{word.hanzi}</Text>
      <Text style={styles.pinyin}>{word.pinyin}</Text>
      <Text style={styles.body}>{word.meaning}</Text>
      <View style={styles.controls}>
        <Control label={status === "saved" ? "Saved to your word bank" : status === "saving" ? "Saving…" : status === "failed" ? "Retry saving word" : "Save word"}
          disabled={status === "saving" || status === "saved"} onPress={() => void saveWord()} />
        <Control label="Close word" onPress={onClose} />
      </View>
    </View>
  );
}

function Control({ label, selected, disabled, onPress }: { label: string; selected?: boolean; disabled?: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled}
    style={[styles.control, selected && styles.selected, disabled && styles.disabled]} onPress={onPress}>
    <Text style={[styles.controlText, selected && styles.selectedText]}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER_THEME.bg },
  content: { padding: SPACING.xl, gap: SPACING.lg, paddingBottom: 48 },
  controls: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  disclosure: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center", paddingHorizontal: 12, backgroundColor: PAPER_THEME.cardSolid, borderRadius: RADII.pill, borderWidth: 1, borderColor: PAPER_THEME.border },
  track: { marginTop: 6, height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: PAPER_THEME.border },
  fill: { height: "100%", backgroundColor: PAPER_THEME.jade[600] },
  scene: { minHeight: 190, justifyContent: "flex-end", borderRadius: RADII.xl, overflow: "hidden", backgroundColor: PAPER_THEME.ink },
  sceneCopy: { backgroundColor: "rgba(24,24,27,0.72)", padding: SPACING.lg, gap: 4 },
  sceneTitle: { fontFamily: FONTS.serif, fontSize: 34, color: "#fff" },
  sceneTag: { fontFamily: FONTS.monoBold, fontSize: 10, letterSpacing: 1, color: PAPER_THEME.jade[100] },
  sceneLabel: { fontFamily: FONTS.outfit, color: "#fff" },
  card: { backgroundColor: PAPER_THEME.cardSolid, borderRadius: RADII.lg, borderWidth: 1, borderColor: PAPER_THEME.border, padding: SPACING.lg, gap: 12 },
  title: { fontFamily: FONTS.serif, fontSize: 26, color: PAPER_THEME.ink },
  control: { minHeight: 44, justifyContent: "center", borderWidth: 1, borderColor: PAPER_THEME.borderStrong, borderRadius: RADII.pill, paddingHorizontal: 12, paddingVertical: 8 },
  selected: { backgroundColor: PAPER_THEME.jade[600], borderColor: PAPER_THEME.jade[600] },
  controlText: { fontFamily: FONTS.outfitSemiBold, color: PAPER_THEME.ink },
  selectedText: { color: "#fff" },
  disabled: { opacity: 0.5 },
  line: { padding: SPACING.md, gap: 6, borderLeftWidth: 2, borderLeftColor: PAPER_THEME.jade[600], backgroundColor: PAPER_THEME.bg },
  zh: { fontFamily: FONTS.serif, fontSize: 22, color: PAPER_THEME.ink },
  pinyin: { fontFamily: FONTS.outfit, color: PAPER_THEME.jade[600] },
  body: { fontFamily: FONTS.outfit, color: PAPER_THEME.ink },
  muted: { fontFamily: FONTS.outfit, color: PAPER_THEME.muted },
});
