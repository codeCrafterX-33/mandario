import { withLearningAccess } from "@/auth/withLearningAccess";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useIsFocused } from "@react-navigation/native";
import { Check, ChevronDown, Pause, Play } from "lucide-react-native";
import { useAudioPlayer, useAudioPlayerStatus, type AudioPlayer } from "expo-audio";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ActivityIndicator, AppState, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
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
import { bookSerif, ListeningLab } from "@/features/listening/ListeningLab";
import { ConversationSlider, ConversationVolume } from "@/features/listening/ConversationVolume";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { LaoshiMessage } from "@/components/LaoshiMessage";
import { FONTS, LISTENING_THEME as lab, RADII, SPACING } from "@/theme/tokens";

type Episode = MobileListeningResponse["episodes"][number];
type Attempt = MobileListeningResponse["attempts"][number];
type SavedCheck = Pick<Attempt, "id" | "firstAnswers" | "listeningMeta" | "measurementVersion" | "independentScore">;
type Stage = "Listen" | "Listening check" | "Guided Review" | "Speaking";
const layers = ["Audio only", "Chinese", "Chinese and pinyin", "With English"];
const emptySpeaking = (): ListeningSpeaking => ({ shadowedLines: [], recordedLines: [], peekedLines: [], completedRoles: [] });
const toneColors = lab.tones;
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
  const [recording, setRecording] = useState(false);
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
    <ListeningLab active={active} tracks={tracks} episodes={visible} attempts={data?.attempts}
      select={setSelection} recording={recording}>
      {active ? (
        <EpisodePractice key={`${userId ?? "guest"}:${active.id}:${active.contentVersion}`} episode={active} initial={attempt}
          recording={recording} setRecording={setRecording} />
      ) : isPending ? (
        <ScreenSkeleton variant="listening" label="Loading listening episodes" />
      ) : (
        <Text style={styles.muted}>{isError ? isSignedIn ? "Couldn’t load the listening lab." : "Sign in to open the listening lab." : "No listening episodes available yet."}</Text>
      )}
      {isError && isSignedIn && <Control label="Try again" onPress={() => void refetch()} />}
    </ListeningLab>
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
  const { play: startPlayback, stop, isPlaying, togglePause, changeRate } = useMandarioAudio();
  // Expo releases a changed source during render. Hold the native handle for
  // this keyed episode; interrupt before replacing or releasing its source.
  const source = episode.audioUrl ? assetUrl(episode.audioUrl) : null;
  const [initialSource] = useState(source);
  const loadedSource = useRef(source);
  const player = useAudioPlayer(initialSource, 250);
  const playerMounted = useRef(false);
  const seekRequest = useRef(0);
  const seeking = useRef(false);
  const sampler = useRef<ReturnType<ReturnType<typeof listeningMeter>["start"]>>(undefined);
  const [conversation, setConversation] = useState(false);
  const [audioError, setAudioError] = useState("");
  function play(options: Parameters<typeof startPlayback>[0]) {
    setConversation(false);
    setAudioError("");
    meter.current.stop();
    return startPlayback({ onError: () => setAudioError("This line could not load. Try again."), ...options });
  }
  const [stage, setStage] = useState<Stage>(initial?.firstAnswers?.length || initial?.listeningMeta?.checkStarted ? "Listening check" : "Listen");
  const [useTones, setUseTones] = useState(true);
  const [speaking, setSpeaking] = useState(initial?.speakingMeta ?? emptySpeaking);
  const speakingRef = useRef(speaking);
  const [layer, setLayer] = useState(1);
  const [rate, setRate] = useState(1);
  const [mode, setMode] = useState<"echo" | "role" | "challenge">("echo");
  const [chosenRole, setChosenRole] = useState<string>();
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
  const freeResponse = mode === "challenge";
  const challenge = episode.speakingChallenge;
  const cueLine = challenge && lines[challenge.cue];
  const exampleLine = challenge && lines[challenge.example];
  const roles = Array.from(new Set(lines.flatMap((line) => line.speaker ? [line.speaker] : [])));
  const finished = answers.length >= episode.questions.length;
  const started = measurement.current.coverage.checkStarted || answers.length > 0;
  const score = episode.questions.filter((q, index) => answers[index] === q.answer).length;
  const stages: { label: string; value: Stage }[] = [
    { label: "Listening Check", value: started ? "Listening check" : "Listen" },
    { label: "Guided Review", value: "Guided Review" },
    { label: "Speaking Studio", value: "Speaking" },
  ];
  const current = episode.questions[answers.length];

  useLayoutEffect(() => {
    playerMounted.current = true;
    if (loadedSource.current !== source) {
      player.replace(source);
      loadedSource.current = source;
    }
    return () => {
      playerMounted.current = false;
      seekRequest.current++;
      seeking.current = false;
      meter.current.stop();
      stop(); // precedes useAudioPlayer's passive native release
    };
  }, [source, player, stop]);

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
    setRole(undefined); setCue(undefined); setRoleFinished(false); setMode("echo");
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
    if (recording || !playerMounted.current) return;
    setAudioError("");
    sampler.current = meter.current.start(rate);
    if (conversation && togglePause()) return;
    if (isPlaying && conversation) { stop(); return; } // cancel a pending audio-session request
    roleRequest.current++;
    loop.current = false; setLooping(false); setActiveLine(undefined);
    setRole(undefined); setCue(undefined); setRoleFinished(false);
    setConversation(true);
    if (source && player.currentStatus?.playbackState === "failed") player.replace(source);
    startPlayback({ url: episode.audioUrl, text: "", rate, transport: player,
      onError: () => setAudioError("The recording could not load. Try again or use Skip to questions."),
      onProgress: (position, duration) => {
        const { coverage } = measurement.current;
        if (seeking.current || coverage.checkStarted || answers.length) return;
        const observed = sampler.current?.(position, duration);
        if (!observed) return;
        coverage.playedRatio = Math.max(coverage.playedRatio, observed.playedRatio);
        coverage.normalRatio = Math.max(coverage.normalRatio, observed.normalRatio);
        setCoveragePercent(Math.floor(100 * coverage.playedRatio));
      },
    });
  }

  async function seekEpisode(position: number) {
    if (recording || !playerMounted.current || !source || !Number.isFinite(position)) return;
    const request = ++seekRequest.current;
    // Break the sample even for a small jump that looks like normal playback.
    // Never call play() or setPlaybackRate() here: seeking preserves pause.
    seeking.current = true;
    sampler.current = meter.current.start(rate);
    setAudioError("");
    try {
      if (conversation && position >= player.duration) stop();
      await player.seekTo(position, 0, 0);
    } catch {
      if (request === seekRequest.current) setAudioError("Couldn’t move to that point. Try again.");
    } finally {
      if (request === seekRequest.current) seeking.current = false;
    }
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

  function chooseSpeakingMode(next: typeof mode) {
    roleRequest.current++;
    stop(); setRole(undefined); setCue(undefined); setRoleFinished(false);
    setMode(next); setShowCue(false); setWord(undefined);
  }

  function changeSpeed(next: number) {
    if (rate === next || recording || save === "loading") return;
    if (conversation) {
      sampler.current = meter.current.start(next);
      changeRate(next);
    } else {
      meter.current.stop(); stop();
    }
    loop.current = false; setLooping(false);
    if (role) chooseSpeakingMode("role");
    setRate(next);
    if (next < 1) {
      measurement.current.assistance.slowModeUsed = true;
      assist();
    }
  }

  function startAgain() {
    if (recording || save !== "idle") return;
    switchStage("Listen");
    meter.current = listeningMeter();
    measurement.current = { measured: true, coverage: { ...emptyCoverage(), repeated: true }, assistance: emptyAssistance() };
    speakingRef.current = emptySpeaking(); setSpeaking(speakingRef.current);
    setConfirmed(undefined); setRate(1); setLayer(1); setEchoLine(0);
    if (source) void seekEpisode(0);
    setAudioError("");
    setReviewChoices({}); setCoveragePercent(0); setAttemptId(randomUUID()); setAnswers([]); setChoice(undefined);
  }

  return (
    <View style={styles.practice}>
      <View accessibilityLabel="Practice sections" style={styles.controls}>
        {stages.map(({ label, value }) => <Control key={label} label={label} tab
          checked={finished && value === "Listening check"} selected={stage === value}
          disabled={recording || save === "loading"} onPress={() => { if (value !== stage) switchStage(value); }} />)}
      </View>
      <View accessibilityLabel="Playback speed" style={[styles.controls, styles.speed]}>
        <Text style={styles.body}>Speed</Text>
        {[0.8, 1].map(speed => <Control flex key={speed} label={speed.toFixed(1) + "x"}
          selected={rate === speed} disabled={recording || save === "loading"} onPress={() => changeSpeed(speed)} />)}
      </View>
      <ConversationPlayer player={player} playing={isPlaying && conversation}
        disabled={recording || save === "loading"} onPress={playEpisode} onSeek={seekEpisode} />
      {!!audioError && <Text accessibilityRole="alert" style={styles.error}>{audioError}</Text>}
      {save === "saving" && <Text style={styles.muted}>Saving progress…</Text>}
      {save === "failed" && <Control label={stage === "Speaking" ? "Retry saving practice" : "Couldn’t save progress. Try again"}
        onPress={() => void persist(answers)} />}
      {(stage === "Listen" || stage === "Listening check") && (
        <>
          <Text accessibilityRole="header" style={styles.title}>{finished ? "Listening Check complete" : "Listening Check"}</Text>
          {finished ? (
            <>
              <LaoshiMessage celebrate message={`You finished this Listening Check (${score} / ${episode.questions.length}). Open Guided Review to inspect your answers and transcript, or start a fresh attempt.`} />
              <Text accessibilityLiveRegion="polite" style={styles.body}>
                {confirmed?.id === attemptId && resultLabel(confirmed) + ": "}{score} / {episode.questions.length} correct
              </Text>
              <View style={styles.controls}>
                <Control primary label="Open Guided Review" onPress={() => switchStage("Guided Review")} />
                <Control label="Go to Speaking Studio" onPress={() => switchStage("Speaking")} />
              </View>
            </>
          ) : <>
            <LaoshiMessage message={`Listen to the conversation, then answer ${episode.questions.length} questions about what you hear. Answer every question before checking clues.`} />
            {!!episode.setting && <Text style={styles.body}>{episode.setting}</Text>}
            {episode.preListen?.map(item => <View key={item.chinese} style={styles.phrase}>
              <Text style={styles.pinyin}><Text style={styles.question}>{item.chinese}</Text> {item.pinyin}</Text>
              <Text style={styles.body}>{item.english}</Text>
            </View>)}
            {!started ? <>
              <Text style={styles.body}>{coveragePercent}% of the conversation played. Listen to at least 80% before starting, or choose to skip.</Text>
              <View accessibilityRole="progressbar" accessibilityLabel="Conversation playback coverage"
                accessibilityValue={{ min: 0, max: 100, now: coveragePercent }} style={styles.track}>
                <View style={[styles.fill, { width: `${coveragePercent}%` }]} />
              </View>
              <View style={styles.controls}>
                <Control flex label="Ready for the questions" disabled={save !== "idle" || coveragePercent < 80} onPress={() => beginCheck(false)} />
                <Control flex label="Skip to questions" disabled={save !== "idle"} onPress={() => beginCheck(true)} />
              </View>
            </> : current && <View style={styles.line}>
              <Text style={styles.eyebrow}>Question {answers.length + 1} of {episode.questions.length}</Text>
              <Text accessibilityRole="header" style={styles.question}>{current.prompt}</Text>
              {current.options.map((option, index) => <Control key={index} label={option} selected={choice === index} onPress={() => setChoice(index)} />)}
              <Control primary label={answers.length + 1 === episode.questions.length ? "Finish listening check" : "Save answer & next question"}
                disabled={choice === undefined || save !== "idle"} onPress={confirmAnswer} />
              <Text style={styles.body}>Your first answer is saved when you continue. Feedback appears after the final question.</Text>
            </View>}
          </>}
        </>
      )}
      {stage === "Guided Review" && (
        <>
          <Text accessibilityRole="header" style={styles.title}>Guided Review</Text>
          <LaoshiMessage message={finished
            ? `Review all ${episode.questions.length} questions below. Questions you got right show your saved answer; missed questions let you replay the clue and practise again.`
            : "You can explore the transcript now. When you return to Listening Check, your result will be recorded as assisted practice."} />
          {finished && <>
            <Text style={styles.body}>{confirmed?.id === attemptId && resultLabel(confirmed) + ": "}{score} / {episode.questions.length}</Text>
            <Text style={styles.body}>This listening result stays unchanged during review and speaking practice.</Text>
            {episode.questions.map((question, index) => {
              const correct = answers[index] === question.answer;
              const repaired = measurement.current.assistance.correctedQuestions.includes(index);
              const chosen = repaired ? question.answer : reviewChoices[index];
              const playing = question.line != null && activeLine === question.line && isPlaying;
              return <View key={index} style={styles.line}>
                <View style={styles.head}>
                  <Text style={styles.eyebrow}>Question {index + 1} of {episode.questions.length}</Text>
                  <Text accessibilityLiveRegion="polite" style={[styles.status, !(correct || repaired) && styles.missed]}>
                    {correct ? "Correct" : repaired ? "Corrected in review" : "Practise again"}
                  </Text>
                </View>
                <Text accessibilityRole="header" style={styles.question}>{question.prompt}</Text>
                {correct ? <>
                  <Text style={styles.body}>Correct on your first answer: {question.options[question.answer]}</Text>
                  {question.options.map((option, i) =>
                    <View key={i} style={[styles.answer, i === question.answer && styles.correct]}>
                      <Text style={styles.body}>{option}</Text>
                      {i === question.answer && <Text style={styles.status}>✓ Your answer</Text>}
                    </View>)}
                </> : <Text style={styles.body}>Your first answer: <Text style={styles.wrong}>{question.options[answers[index]]}</Text>. Listen to the clue and try again.</Text>}
                {(question.cue || question.line != null) && <View style={styles.clue}>
                  {!!question.cue && <Text style={styles.body}>{correct ? "Clue: " : ""}{question.cue}</Text>}
                  {question.line != null && <Control label={playing ? `Playing line ${question.line + 1}` :
                    correct ? `Replay line ${question.line + 1}` : "Hear the clue"} selected={playing} onPress={() => replay(question.line!)} />}
                </View>}
                {!correct && <>
                  {question.options.map((option, value) => (
                    <Control key={value} label={option} selected={chosen === value} wrong={chosen === value && !repaired}
                      disabled={save !== "idle" || repaired} onPress={() => {
                        setReviewChoices(previous => ({ ...previous, [index]: value }));
                        if (value === question.answer && !measurement.current.assistance.correctedQuestions.includes(index)) {
                          measurement.current.assistance.correctedQuestions = [...measurement.current.assistance.correctedQuestions, index];
                          void persist(answers);
                        }
                      }} />
                  ))}
                  {chosen !== undefined && <Text accessibilityLiveRegion="polite" style={styles.muted}>
                    {repaired ? "Correct in assisted practice." : "Replay the clue and try again."}
                  </Text>}
                </>}
              </View>;
            })}
          </>}
          <Selector label="Transcript" options={layers} value={layer}
            onChange={index => { setLayer(index); setWord(undefined); assist(index); }} />
          {layer >= 2 && <Control label="Tone colors" selected={useTones} onPress={() => setUseTones(!useTones)} />}
          {layer === 0 && <Text style={styles.muted}>Audio only. Choose Chinese, Chinese and pinyin, or With English above to reveal the transcript.</Text>}
          <View style={styles.book} accessibilityLabel="Conversation pages">
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Svg width="100%" height="100%">
                <Defs><LinearGradient id="spine" x1="0%" y1="0%" x2="100%" y2="0%">
                  <Stop offset="0" stopColor="#d9c8a8" />
                  <Stop offset="0.07" stopColor={lab.paper} />
                  <Stop offset="0.96" stopColor={lab.paper} />
                  <Stop offset="1" stopColor="#f2e8d4" />
                </LinearGradient></Defs>
                <Rect width="100%" height="100%" fill="url(#spine)" />
              </Svg>
            </View>
            {lines.map((line, index) => (
              <View key={index} style={styles.entry}>
                <Control label={`Hear ${line.speaker ?? "speaker"} · line ${index + 1}`}
                  selected={activeLine === index && isPlaying} onPress={() => replay(index)} />
                {layer >= 1 && chineseLine(index)}
                {layer >= 2 && <TonePinyin line={line} colored={useTones} />}
                {layer >= 3 && <Text style={styles.body}>{line.en}</Text>}
                {word?.line === index && <WordInspector key={word.value.hanzi} word={word.value} onClose={() => setWord(undefined)} />}
                {activeLine === index && (
                  <View style={styles.controls}>
                    <Control flex label="Previous line" disabled={index === 0} onPress={() => replay(index - 1)} />
                    <Control flex label="Next line" disabled={index === lines.length - 1} onPress={() => replay(index + 1)} />
                    <Control flex label={looping ? "Loop this line: on" : "Loop this line: off"} selected={looping} onPress={() => {
                      loop.current = !loop.current;
                      setLooping(loop.current);
                      if (loop.current && !isPlaying) replay(index);
                    }} />
                    <Control flex label="Close line controls" onPress={() => {
                      stop(); loop.current = false; setLooping(false); setActiveLine(undefined);
                    }} />
                  </View>
                )}
              </View>
            ))}
          </View>
        </>
      )}
      {stage === "Speaking" && (
        <>
          <Text accessibilityRole="header" style={styles.title}>Speaking Studio</Text>
          <LaoshiMessage message="Repeat a line, take a role in the conversation, or record an answer in your own words." />
          <View style={styles.controls}>
            <Control flex label="Repeat & compare" selected={mode === "echo"} disabled={recording} onPress={() => chooseSpeakingMode("echo")} />
            {roles.length > 0 && <Control flex label="Role-play" selected={mode === "role"} disabled={recording} onPress={() => chooseSpeakingMode("role")} />}
            {!!cueLine && !!exampleLine && <Control flex label="Speaking challenge" selected={freeResponse} disabled={recording}
              onPress={() => chooseSpeakingMode("challenge")} />}
          </View>
          {freeResponse && challenge && cueLine && exampleLine ? <>
            <Text accessibilityRole="header" style={styles.question}>Your turn</Text>
            <Text style={styles.body}>{challenge.task}</Text>
            {chineseLine(challenge.cue)}
            <View style={styles.controls}>
              <Control label={isPlaying && !conversation ? "Stop" : `Hear ${cueLine.speaker ?? "speaker"}`} disabled={recording}
                onPress={() => isPlaying && !conversation ? stop() : play({ url: cueLine.audioUrl, text: cueLine.zh, rate })} />
              <Control label={showCue ? "Hide the meaning" : "Show the meaning"} onPress={() => setShowCue(!showCue)} />
            </View>
            {showCue && <Text style={styles.body}>{cueLine.en}</Text>}
            <LocalRecorder key="challenge" onRecordingChange={setRecording} rate={rate}
              modelUrl={exampleLine.audioUrl} modelText={exampleLine.zh}
              onRecorded={() => markSpeaking("recordedLines", challenge.example)} />
          </> : <>
            {mode === "echo" && lines[echoLine] && <>
              <Selector label="Practise a line" options={lines.map((line, i) => `Line ${i + 1} · ${line.speaker ?? "speaker"}`)}
                value={echoLine} disabled={recording} onChange={i => { stop(); setWord(undefined); setEchoLine(i); }} />
              <Text style={styles.body}>Line {echoLine + 1} of {lines.length} · {lines[echoLine].speaker}</Text>
              {chineseLine(echoLine)}
              <TonePinyin line={lines[echoLine]} colored={useTones} />
              <Text style={styles.body}>{lines[echoLine].en}</Text>
              <Control label="I practised this line aloud" selected={speaking.shadowedLines.includes(echoLine)}
                disabled={recording} onPress={() => markSpeaking("shadowedLines", echoLine)} />
            </>}
            {mode === "role" && roles.length > 0 && <>
              <Selector label="Your role" options={roles} value={Math.max(0, roles.indexOf(chosenRole ?? ""))}
                disabled={recording} onChange={i => { chooseSpeakingMode("role"); setChosenRole(roles[i]); }} />
              <Control label="Show a response timer" selected={timed} disabled={recording} onPress={() => setTimed(!timed)} />
              <Control label="Start role-play" disabled={recording} onPress={() => {
                const speaker = chosenRole ?? roles[0];
                stop(); setWord(undefined); setRole(speaker); setRoleFinished(false); playPartnerTurns(speaker, 0);
              }} />
            </>}
            {role && roleFinished && <Text accessibilityLiveRegion="polite" style={styles.body}>You reached the end of the scene. Choose a speaker to practise again.</Text>}
            {role && isPlaying && cue === undefined && <Control label="Stop role practice" onPress={() => chooseSpeakingMode("role")} />}
            {role && cue !== undefined && lines[cue] && (
              <View style={styles.line}>
                <Text accessibilityLiveRegion="polite" style={styles.body}>Line {cue + 1} of {lines.length} · Your turn as {role}</Text>
                <Text style={styles.body}>{episode.intentCues?.[cue] || lines[cue].en}</Text>
                {timed && !!lines[cue].audioUrl && <ResponseTimer key={`${roleRequest.current}-${cue}`} url={lines[cue].audioUrl} rate={rate} />}
                {showCue && <>
                  {chineseLine(cue)}
                  <TonePinyin line={lines[cue]} colored={useTones} />
                </>}
                <View style={styles.controls}>
                  <Control label="Peek at the Chinese" selected={showCue} disabled={recording} onPress={() => { if (!showCue) markSpeaking("peekedLines", cue); setShowCue(!showCue); }} />
                  <Control label="Continue turn →" disabled={recording} onPress={() => {
                    stop(); setWord(undefined); playPartnerTurns(role, cue + 1);
                  }} />
                </View>
              </View>
            )}
            {(mode === "echo" || cue !== undefined) && lines[cue ?? echoLine] && (
              <LocalRecorder key={role ? `role-${cue}` : `echo-${echoLine}`} onRecordingChange={setRecording} rate={rate}
                modelUrl={lines[cue ?? echoLine].audioUrl} modelText={lines[cue ?? echoLine].zh}
                onRecorded={() => markSpeaking("recordedLines", cue ?? echoLine)} />
            )}
          </>}
          {word && <WordInspector key={word.value.hanzi} word={word.value} onClose={() => setWord(undefined)} />}
          <Text accessibilityLiveRegion="polite" style={styles.muted}>{speaking.shadowedLines.length} practised aloud · {speaking.recordedLines.length} recorded · {speaking.completedRoles.length} roles completed</Text>
        </>
      )}
      {finished && <View style={styles.controls}>
        {stage === "Guided Review" && <Control primary label="Continue to Speaking Studio" onPress={() => switchStage("Speaking")} />}
        <Control label="Start another listening attempt" disabled={recording || save !== "idle"} onPress={startAgain} />
      </View>}
      {!!episode.prerequisite && <Pressable accessibilityRole="link" disabled={recording}
        style={({ pressed }) => [styles.link, (recording || pressed) && styles.disabled]}
        onPress={() => router.push({ pathname: "/learn/[slug]", params: { slug: episode.prerequisite } })}>
        <Text style={styles.related}>Practise the lesson vocabulary →</Text>
      </Pressable>}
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

function timeLabel(time: number) {
  return Math.floor(time / 60) + ":" + String(Math.floor(time % 60)).padStart(2, "0");
}

function ConversationPlayer({ player, playing, disabled, onPress, onSeek }: {
  player: AudioPlayer; playing: boolean; disabled: boolean; onPress: () => void; onSeek: (time: number) => void;
}) {
  const status = useAudioPlayerStatus(player);
  const { fontScale = 1 } = useWindowDimensions();
  const [preview, setPreview] = useState<number | null>(null);
  const [gain, setGain] = useState({ volume: 1, muted: false });
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, [player]);
  const duration = Number.isFinite(status.duration) && status.duration > 0 ? status.duration : 0;
  const position = Number.isFinite(status.currentTime) ? Math.min(duration, Math.max(0, status.currentTime)) : 0;
  const time = timeLabel(preview === null ? position : preview * duration);
  const total = duration ? timeLabel(duration) : "–:––";
  const loading = playing && !status.playing && (status.isBuffering || !status.isLoaded);
  const Icon = playing ? Pause : Play;

  function applyGain(volume: number, muted: boolean) {
    if (!mounted.current || disabled) return;
    // Expo Android restores the previous volume when given zero. Explicitly
    // mute the episode and remember the last audible level on both platforms.
    player.muted = muted;
    player.volume = volume;
    setGain({ volume, muted });
  }

  return <View style={styles.player}>
    <View style={[styles.transport, { flexBasis: 108 + 76 * fontScale }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={playing ? "Pause episode" : "Play episode"}
        disabled={disabled} accessibilityState={{ disabled, busy: loading }} onPress={onPress}
        style={({ pressed }) => [styles.play, (disabled || pressed) && styles.disabled]}>
        {loading ? <ActivityIndicator color={lab.ink} /> : <Icon size={17} fill={lab.ink} color={lab.ink} />}
      </Pressable>
      <Text style={styles.elapsed}>{time} / {total}</Text>
      <ConversationSlider label="Playback position" valueText={time + " of " + total}
        value={duration ? position / duration : 0} step={duration ? 5 / duration : 0}
        disabled={disabled || !duration} onPreview={setPreview} onCommit={value => onSeek(value * duration)} />
    </View>
    <View style={styles.volume}>
      <ConversationVolume {...gain} disabled={disabled}
        onToggleMute={() => applyGain(gain.volume, !gain.muted)}
        onVolumeChange={volume => applyGain(volume || gain.volume, volume === 0)} />
    </View>
  </View>;
}

function Selector({ label, options, value, onChange, disabled }: {
  label: string; options: string[]; value: number; onChange: (index: number) => void; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return <View style={styles.choices}>
    <Text style={styles.body}>{label}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={label + ": " + options[value]}
      accessibilityState={{ expanded: open, disabled }} disabled={disabled} onPress={() => setOpen(!open)}
      style={({ pressed }) => [styles.control, styles.selector, (disabled || pressed) && styles.disabled]}>
      <Text style={styles.optionText}>{options[value]}</Text>
      <ChevronDown color={lab.jade} size={18} />
    </Pressable>
    {open && <View style={styles.choices}>
      {options.map((option, index) => <Control key={index} label={option} selected={index === value} disabled={disabled}
        onPress={() => { setOpen(false); if (index !== value) onChange(index); }} />)}
    </View>}
  </View>;
}

function Control({ label, selected, disabled, onPress, primary, tab, checked, flex, wrong }: {
  label: string; selected?: boolean; disabled?: boolean; onPress: () => void;
  primary?: boolean; tab?: boolean; checked?: boolean; flex?: boolean; wrong?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected, disabled }}
    disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.control, (flex || tab) && styles.flexControl, (primary || selected) && styles.selected,
      selected && tab && styles.activeTab, wrong && styles.incorrect, (disabled || pressed) && styles.disabled]}>
    <Text style={[styles.controlText, (selected || primary) && styles.selectedText]}>{label}</Text>
    {checked && <Check size={16} color={selected ? lab.paper : lab.jade} />}
  </Pressable>;
}

const styles = StyleSheet.create({
  practice: { marginTop: SPACING.lg, gap: SPACING.lg },
  controls: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  speed: { alignItems: "center" },
  player: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", paddingLeft: SPACING.xs, paddingRight: SPACING.md,
    backgroundColor: "#f1f3f4", borderRadius: 27, minHeight: 54, paddingVertical: 5 },
  transport: { flexDirection: "row", alignItems: "center", flexGrow: 4, flexShrink: 1, maxWidth: "100%" },
  volume: { flexBasis: 108, flexGrow: 1 },
  play: { minWidth: Platform.OS === "android" ? 48 : 44, minHeight: Platform.OS === "android" ? 48 : 44,
    alignItems: "center", justifyContent: "center" },
  elapsed: { color: lab.ink, fontSize: 14, fontVariant: ["tabular-nums"], flexShrink: 1, marginRight: SPACING.sm },
  track: { height: 9, borderRadius: 5, overflow: "hidden", backgroundColor: lab.rule },
  fill: { height: "100%", backgroundColor: lab.jade },
  title: { fontFamily: bookSerif, fontSize: 26.4, color: lab.ink, marginTop: SPACING.sm },
  control: { minHeight: 44, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6,
    borderWidth: 1, borderColor: lab.control, borderRadius: 9, paddingHorizontal: 12, paddingVertical: 9,
    backgroundColor: "#fff", maxWidth: "100%" },
  flexControl: { flexGrow: 1, flexShrink: 1, flexBasis: 128 },
  selected: { backgroundColor: lab.jade, borderColor: lab.jade },
  incorrect: { backgroundColor: lab.wrong, borderColor: lab.wrong },
  activeTab: { backgroundColor: lab.clay, borderColor: lab.clayBorder, shadowColor: lab.clay,
    shadowOpacity: 0.24, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  controlText: { fontFamily: FONTS.outfit, color: lab.ink, fontSize: 16, textAlign: "center", flexShrink: 1 },
  selectedText: { color: "#fff", fontFamily: FONTS.outfitSemiBold },
  disabled: { opacity: 0.55 },
  line: { paddingHorizontal: SPACING.xl, paddingVertical: 18, gap: SPACING.md, borderWidth: 1,
    borderColor: lab.rule, borderRadius: 14, backgroundColor: lab.card },
  phrase: { paddingTop: SPACING.md, borderTopWidth: 1, borderTopColor: lab.rule },
  zh: { fontSize: 21, lineHeight: 33, color: lab.ink },
  pinyin: { fontFamily: FONTS.outfit, fontSize: 16, color: "#55705e" },
  body: { fontFamily: FONTS.outfit, fontSize: 16, color: lab.ink },
  muted: { fontFamily: FONTS.outfit, fontSize: 15, color: lab.muted },
  error: { fontFamily: FONTS.outfitSemiBold, fontSize: 15, color: lab.wrong },
  eyebrow: { fontFamily: FONTS.monoBold, letterSpacing: 0.84, fontSize: 12, color: lab.muted, textTransform: "uppercase" },
  question: { fontFamily: FONTS.outfitSemiBold, color: lab.ink, fontSize: 18 },
  choices: { gap: SPACING.sm },
  selector: { justifyContent: "space-between", borderColor: lab.sageBorder, backgroundColor: "#f5f8ee", maxWidth: 320 },
  optionText: { fontFamily: FONTS.outfitMedium, fontSize: 16, color: lab.jade, flexShrink: 1 },
  related: { color: lab.jade, textDecorationLine: "underline", fontSize: 16, fontFamily: FONTS.outfit },
  link: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start", marginTop: SPACING.lg },
  head: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", justifyContent: "space-between", gap: 8 },
  status: { alignSelf: "flex-start", color: lab.jade, backgroundColor: lab.sage, borderRadius: RADII.pill,
    overflow: "hidden", fontFamily: FONTS.outfitSemiBold, fontSize: 13, paddingVertical: 4, paddingHorizontal: 10 },
  missed: { color: lab.missed, backgroundColor: lab.missedBg },
  wrong: { color: lab.wrong, textDecorationLine: "line-through" },
  clue: { gap: SPACING.md, padding: SPACING.md, backgroundColor: lab.margin, borderRadius: RADII.sm },
  answer: { borderRadius: 9, borderWidth: 1, borderColor: lab.rule, minHeight: 44, padding: SPACING.md,
    flexDirection: "row", alignItems: "center", flexWrap: "wrap", justifyContent: "space-between", gap: 8 },
  correct: { borderColor: lab.jade, backgroundColor: lab.sage },
  book: { borderColor: "#d3c5ac", borderWidth: 1, borderRadius: 16, borderTopLeftRadius: 6, borderBottomLeftRadius: 6,
    overflow: "hidden", paddingVertical: 16, paddingLeft: 28, paddingRight: 20 },
  entry: { paddingVertical: SPACING.lg, gap: SPACING.sm, borderBottomWidth: 1, borderColor: lab.rule },
});
