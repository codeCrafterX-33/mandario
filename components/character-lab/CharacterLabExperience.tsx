"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { characterRecording } from "@/lib/character-audio";
import Link from "next/link";
import { Printer, Square, Volume2 } from "lucide-react";
import { worksheetHref } from "@/lib/worksheet-input";
import { lessonReturnHref, type CharacterDrill } from "@/lib/character-drill";
import { DrillShare } from "./DrillShare";
import { StrokeGifExport } from "./StrokeGifExport";
import { CharacterScriptComparison } from "./CharacterScriptComparison";
import { SyllableBreakdown, useCharacterPinyin } from "./SyllableBreakdown";
import { practiceRecording, verifiedRadical, type PracticeRecording } from "@/lib/character-board-info";
import { WebScreenSkeleton } from "@/components/ui/WebScreenSkeleton";
import { SelectField } from "@/components/ui/SelectField";
import type { CharacterLabEntry } from "@/lib/character-lab-corpus";
import { characterLabLevels, parseCharacterLabLevel, type CharacterLabLevel } from "@/lib/character-lab-levels";
import {
  createCharacterWritingSession,
  getWritingRetryIds,
  isWritingReviewDue,
  type CharacterWritingOutcome,
} from "@/lib/character-lab-progress";
import { searchCharacterLab } from "@/lib/character-lab-search";
import { characterInLesson } from "@/lib/character-lab-presentation";
import { CharacterPracticePad } from "./CharacterPracticePad";
import { CharacterBrowseCard } from "./CharacterBrowseCard";
import { useCharacterWritingSync } from "./useCharacterWritingSync";

type Mode = "watch" | "trace" | "memory";
type View = "home" | "practice" | "summary";
type Result = { id: string; outcome: CharacterWritingOutcome; misses?: number };

const MODES: readonly { id: Mode; label: string; instructions: string }[] = [
  { id: "watch", label: "Watch", instructions: "Watch where each stroke starts, which way it moves, and what comes next." },
  { id: "trace", label: "Trace", instructions: "Follow the guide with your finger, stylus, or mouse. Take your time with each stroke." },
  { id: "memory", label: "From memory", instructions: "Use the meaning and pinyin to recall the character. The outline is hidden." },
];

const OUTCOME_TEXT: Record<CharacterWritingOutcome, string> = {
  unaided: "Written unaided",
  assisted: "Written with help",
  missed: "Review later",
  ungraded: "Not scored",
};

export function CharacterLabExperience({ catalogue, levelOrder, initialLevel = 1, initialLesson, userId, syncEnabled, drill }: {
  drill?: CharacterDrill | null;
  catalogue: readonly CharacterLabEntry[];
  levelOrder?: Readonly<Record<CharacterLabLevel, readonly string[]>>;
  initialLevel?: CharacterLabLevel;
  initialLesson: string | null;
  userId: string | null;
  syncEnabled: boolean;
}) {
  const catalogueById = useMemo(() => new Map(catalogue.map(item => [item.id, item])), [catalogue]);
  const [level, setLevel] = useState<CharacterLabLevel>(initialLevel);
  const levelEntries = useMemo(() => {
    if (!levelOrder) return catalogue.filter(item => item.levels.includes(level));
    return levelOrder[level].flatMap(id => {
      const item = catalogueById.get(id);
      return item ? [item] : [];
    });
  }, [catalogue, catalogueById, level, levelOrder]);
  const lessons = useMemo(() => [...new Map(catalogue.flatMap(item =>
    item.lessons.filter(lesson => lesson.level === level).map(lesson => [lesson.slug, lesson] as const)
  )).values()].sort((a, b) => a.number - b.number), [level, catalogue]);
  const [scope, setScope] = useState(initialLesson ?? "");
  const [query, setQuery] = useState("");
  const [strokeFilter, setStrokeFilter] = useState("");
  const [radicalFilter, setRadicalFilter] = useState("");
  const [sort, setSort] = useState("");
  const [audioError, setAudioError] = useState(false);
  const [practicePlaying, setPracticePlaying] = useState(false);
  const recording = useRef<HTMLAudioElement | null>(null);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const [cardLimit, setCardLimit] = useState(48);
  const [view, setView] = useState<View>(drill ? "practice" : "home");
  const [session, setSession] = useState<string[]>(() => drill?.prompts.map(p => p.id) ?? []);
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<Mode>(drill?.mode ?? "watch");
  const [result, setResult] = useState<Result | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [canGrade, setCanGrade] = useState(false);
  const [now, setNow] = useState(0);
  const { progress, progressRef, ready, status, recordOutcome, hasUndurableChanges, legacyConflict, syncDelayed } = useCharacterWritingSync(userId, syncEnabled);
  const resultRef = useRef<Result | null>(null);
  const viewHeading = useRef<HTMLHeadingElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const previousView = useRef<View>("home");
  const scopedEntries = useMemo(() => (scope ? catalogue.filter(item => item.lessonSlugs.includes(scope)) : levelEntries)
    .map(item => characterInLesson(item, scope, level)), [catalogue, levelEntries, scope, level]);
  const strokeCounts = [...new Set(scopedEntries.map(item => item.strokeCount))].sort((a, b) => a - b);
  const scopedById = useMemo(() => {
    if (!drill) return new Map(scopedEntries.map(item=>[item.id,item]));
    return new Map(drill.prompts.map(prompt => {
      const entry = catalogueById.get(prompt.id)!;
      return [prompt.id, { ...entry, ...prompt, cardExample: null }];
    }));
  }, [scopedEntries, catalogueById, drill]);
  const scopeIds = useMemo(() => scopedEntries.map(item => item.id), [scopedEntries]);
  const dueCount = scopeIds.filter(id => isWritingReviewDue(progress[id], now)).length;
  const practisedCount = scopeIds.filter(id => Boolean(progress[id])).length;
  const newCount = scopeIds.length - practisedCount;
  const sessionPreview = createCharacterWritingSession(scopeIds, progress, now);
  const radicals = [...new Set(scopedEntries.flatMap(item => item.radical ? [item.radical] : []))].sort();
  const visibleEntries = searchCharacterLab(scopedEntries, query, strokeFilter, radicalFilter, sort === "strokes");
  const displayedCount = Math.min(visibleEntries.length, cardLimit);
  const activeLesson = lessons.find(lesson => lesson.slug === scope);
  const current = scopedById.get(session[index]);
  const boardAudio = mode !== "memory" && current ? practiceRecording(current, drill) : undefined;
  const boardRadical = mode !== "memory" ? verifiedRadical(current?.radical) : undefined;
  const currentMode = MODES.find(item => item.id === mode)!;

  useEffect(() => {
    const refreshClock = () => setNow(Date.now());
    refreshClock();
    window.addEventListener("focus", refreshClock);
    const timer = window.setInterval(refreshClock, 30_000);
    return () => {
      window.removeEventListener("focus", refreshClock);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (previousView.current === view) return;
    previousView.current = view;
    viewHeading.current?.focus();
  }, [view]);

  function stopPronunciation() {
    const clip = recording.current;
    recording.current = null;
    clip?.pause();
    if (utterance.current) {
      utterance.current = null;
      window.speechSynthesis.cancel();
    }
  }

  useEffect(() => stopPronunciation, [view]);

  function stopPracticeAudio() {
    stopPronunciation();
    setPracticePlaying(false);
    setAudioError(false);
  }

  function pronounce(hanzi: string, pinyin: string, exactUrl?: string) {
    const shouldStop = Boolean(exactUrl && practicePlaying);
    stopPracticeAudio();
    if (shouldStop) return;
    const url = exactUrl ?? characterRecording(hanzi, pinyin);
    if (!url || typeof Audio === "undefined") {
      if (exactUrl) setAudioError(true);
      else speak(hanzi);
      return;
    }
    setPracticePlaying(Boolean(exactUrl));

    const clip = new Audio(url);
    recording.current = clip;
    const fallback = () => {
      if (recording.current !== clip) return;
      recording.current = null;
      if (exactUrl) {
        setPracticePlaying(false);
        setAudioError(true);
      } else speak(hanzi);
    };
    clip.onended = () => {
      if (recording.current !== clip) return;
      recording.current = null;
      setPracticePlaying(false);
    };
    clip.onerror = fallback;
    clip.play().catch(fallback);
  }

  function speak(hanzi: string) {
    const synth = window.speechSynthesis;
    if (!synth || typeof SpeechSynthesisUtterance === "undefined") {
      setAudioError(true);
      return;
    }
    const voices = synth.getVoices();
    const voice = voices.find(item => /^zh[-_](CN|Hans)/i.test(item.lang))
      ?? voices.find(item => /^(zh|cmn)([-_](TW|Hans|Hant|CN))?$/i.test(item.lang));
    if (voices.length && !voice) {
      setAudioError(true);
      return;
    }
    const speech = new SpeechSynthesisUtterance(hanzi);
    speech.lang = voice?.lang ?? "zh-CN";
    if (voice) speech.voice = voice;
    speech.onend = () => { if (utterance.current === speech) utterance.current = null; };
    speech.onerror = () => {
      if (utterance.current !== speech) return;
      utterance.current = null;
      setAudioError(true);
    };
    utterance.current = speech;
    synth.speak(speech);
  }

  function openCard(id: string, cardIndex: number) {
    stopPracticeAudio();
    resultRef.current = null;
    setResult(null);
    setCanGrade(false);
    setIndex(cardIndex);
    setMode(drill?.mode ?? (progressRef.current[id] ? "memory" : "watch"));
  }

  function start(ids: readonly string[]) {
    const valid = [...new Set(ids)].filter(id => catalogueById.has(id)).slice(0, 5);
    if (!valid.length) return;
    setSession(valid);
    setResults([]);
    openCard(valid[0], 0);
    setView("practice");
  }

  function chooseMode(next: Mode) {
    if (next === mode || resultRef.current) return;
    stopPracticeAudio();
    setCanGrade(false);
    setMode(next);
    window.requestAnimationFrame(() => viewHeading.current?.focus());
  }

  function finish(outcome: CharacterWritingOutcome, misses?: number) {
    if (!current || resultRef.current) return;
    const item = { id: current.id, outcome, misses };
    resultRef.current = item;
    setResult(item);
    window.requestAnimationFrame(() => feedbackRef.current?.focus());
    if (outcome === "ungraded") return;
    const time = Date.now();
    recordOutcome(current.id, outcome, time);
    setNow(time);
  }

  function nextCard() {
    if (!resultRef.current) return;
    setResults([...results, resultRef.current]);
    const next = session[index + 1];
    if (next) {
      openCard(next, index + 1);
      window.requestAnimationFrame(() => viewHeading.current?.focus());
    }
    else setView("summary");
  }

  const retryIds = getWritingRetryIds(results);
  const written = results.filter(item => item.outcome === "unaided").length;
  const ungraded = results.filter(item => item.outcome === "ungraded").length;

  return (
    <div className="character-lab-app">
      {syncDelayed && <p className="character-lab-notice" role="status">Couldn’t sync. Your work is saved on this device.</p>}
      {legacyConflict && <p className="character-lab-notice" role="status">Some older writing progress couldn’t be added to your account. It’s still saved on this device.</p>}
      {status === "unavailable" && <p className="character-lab-notice" role="status">{hasUndurableChanges ? "This practice isn’t saved yet. Keep this tab open until it syncs." : "Couldn’t load your saved writing progress. You can still practise."}</p>}
      {status === "disabled" && <p className="character-lab-notice">Writing progress won’t be saved in this preview.</p>}

      {view === "home" && <>
        <div className="character-lab-worksheet-callout">
          <p>Practise with a pen. Choose the characters you want to print.</p>
          <Link className="character-lab-secondary character-lab-worksheet-link" href={worksheetHref()} prefetch={false}>
            <Printer size={17} aria-hidden="true" /> Make a handwriting worksheet
          </Link>
        </div>
        <section className="character-lab-home-grid" aria-label="Character practice overview">
          <div className="character-lab-panel">
            <div className="character-lab-panel-head">
              <p className="character-lab-kicker">Your next session</p>
              {ready ? <>
                <h2 ref={viewHeading} tabIndex={-1}>{dueCount ? "Review your characters" : newCount ? "Learn a few strokes" : "Practise ahead"}</h2>
                <p>{dueCount ? "Start with characters due for review, then make room for something new." : newCount ? "Learn the shape and stroke order before trying it on a blank grid." : "Nothing is due right now. You can still practise a few characters from this lesson."}</p>
              </> : <WebScreenSkeleton variant="session" className="mt-3" label="Loading writing progress…" />}
            </div>
            {ready && <button type="button" className="character-lab-primary" disabled={!sessionPreview.length}
              onClick={() => start(createCharacterWritingSession(scopeIds, progressRef.current, Date.now()))}>
              {sessionPreview.length > 1 ? `Start a ${sessionPreview.length}-character session`
                : sessionPreview.length === 1 ? "Practise this character" : "No characters in this set"}
            </button>}
          </div>
          <div className="character-lab-panel">
            <div className="character-lab-panel-head">
              <p className="character-lab-kicker">Writing progress</p>
              <h2>Your practice</h2>
              <p>{activeLesson ? activeLesson.title : `Across HSK ${level}`}</p>
            </div>
            <dl className="character-lab-metrics">
              {Object.entries({ Due: dueCount, New: newCount, Practised: practisedCount }).map(([label, count]) => (
                <div key={label}><dt>{label}</dt><dd>{ready ? count : <WebScreenSkeleton variant="line" label="Loading count" decorative />}</dd></div>
              ))}
            </dl>
          </div>
        </section>
        <section className="character-lab-browse" aria-labelledby="character-lab-browse-title">
          <div className="character-lab-panel-head">
            <h2 id="character-lab-browse-title" tabIndex={-1}>Browse characters</h2>
            <p>Find a character and choose a card to practise writing it.</p>
            <Link className="character-lab-text-button" href="/learn/characters/tones" prefetch={false}>Tone contrast</Link>
          </div>
          <div className="character-lab-filters">
            <SelectField
              label="HSK level"
              name="level"
              value={String(level)}
              options={characterLabLevels.map(level => ({ value: String(level), label: `HSK ${level}` }))}
              onValueChange={value => {
                const next = parseCharacterLabLevel(value);
                if (next && next !== level) { setLevel(next); setScope(""); setStrokeFilter(""); setRadicalFilter(""); setCardLimit(48); }
              }}
            />
            {lessons.length > 0 && <SelectField
              label="Lesson"
              name="lesson"
              value={scope}
              onValueChange={value => { setScope(value); setStrokeFilter(""); setRadicalFilter(""); setCardLimit(48); }}
              options={[{ value: "", label: `All HSK ${level} characters` }, ...lessons.map(lesson => ({
                value: lesson.slug, label: `${lesson.number}. ${lesson.title}`,
              }))]}
            />}
            <SelectField
              label="Stroke count"
              name="strokes"
              value={strokeFilter}
              options={[{ value: "", label: "Any stroke count" }, ...strokeCounts.map(count => ({
                value: String(count), label: `${count} ${count === 1 ? "stroke" : "strokes"}`,
              }))]}
              onValueChange={value => { setStrokeFilter(value); setCardLimit(48); }}
            />
            <SelectField label="Radical" name="radical" value={radicalFilter}
              options={[{ value: "", label: "All radicals" }, ...radicals.map(radical => ({ value: radical, label: radical }))]}
              onValueChange={value => { setRadicalFilter(value); setCardLimit(48); }}
            />
            <SelectField label="Sort" name="sort" value={sort}
              options={[{ value: "", label: "HSK order" }, { value: "strokes", label: "Fewest strokes" }]}
              onValueChange={value => { setSort(value); setCardLimit(48); }}
            />
            <label className="character-lab-search">Search characters
              <input type="search" value={query} placeholder="Hanzi, pinyin, or meaning" onChange={event => { setQuery(event.target.value); setCardLimit(48); }} />
            </label>
          </div>
          <p className="character-lab-count" role="status" aria-atomic="true">
            Showing <strong>{displayedCount}{displayedCount !== scopedEntries.length && ` of ${scopedEntries.length}`} {scopedEntries.length === 1 ? "character" : "characters"}</strong>
            {activeLesson ? ` in ${activeLesson.title}.` : ` in HSK ${level}.`}
          </p>
          {audioError && <p className="character-lab-notice" role="status">Mandarin audio is unavailable. Check the speech voices on your device and try again.</p>}
          {visibleEntries.length ? <div className="character-lab-tiles">
            {visibleEntries.slice(0, cardLimit).map(item => {
              const saved = progress[item.id];
              const label = isWritingReviewDue(saved, now) ? "Due for review" : saved ? "Practised" : "New";
              return <CharacterBrowseCard key={item.id} character={item} progressLabel={label}
                disabled={!ready} onPractise={() => start([item.id])} onPronounce={() => pronounce(item.hanzi, item.pinyin)} />;
            })}
          </div> : <p className="character-lab-notice">No matches. Try a different search or filter.</p>}
          {visibleEntries.length > cardLimit && <button type="button" className="character-lab-text-button character-lab-more"
            onClick={() => setCardLimit(limit => limit + 48)}>Show more characters</button>}
        </section>
      </>}

      {drill && !ready && <WebScreenSkeleton variant="practice" label="Preparing your writing drill…" />}
      {view === "practice" && current && (!drill || ready) && <section aria-labelledby="character-lab-practice-heading">
        <div className="character-lab-session-top">
          {drill
            ? <DrillShare key={mode} drill={drill} mode={mode === "memory" ? mode : "trace"}
                exportGlyphs={mode==="watch" ? drill.prompts.map(prompt=>prompt.id) : undefined} />
            : <div className="character-lab-drill-tools">
                <button type="button" className="character-lab-text-button" onClick={() => setView("home")}>← Character Lab</button>
                {mode !== "memory" && <a href={worksheetHref({characters:current.hanzi})}
                  className="character-lab-secondary character-lab-worksheet-link" target="_blank" rel="noopener noreferrer">
                  <Printer aria-hidden="true" size={17} /> Print worksheet
                </a>}
                {mode === "watch" && <StrokeGifExport characters={[current.hanzi]} />}
              </div>}
          <div className="character-lab-session-progress">
            <span>{index + 1} of {session.length}</span>
            <progress aria-label="Completed characters" max={session.length} value={results.length + (result ? 1 : 0)} />
          </div>
        </div>
        <div className="character-lab-session-grid">
          <div className="character-lab-panel character-lab-instructions">
            <p className="character-lab-kicker">Character {index + 1} · {current.strokeCount} strokes</p>
            <h2 id="character-lab-practice-heading" ref={viewHeading} tabIndex={-1}>{currentMode.label}</h2>
            <div className="character-lab-mode-tabs" role="group" aria-label="Writing mode">
              {MODES.map(step => <button type="button" key={step.id} aria-pressed={step.id === mode}
                disabled={Boolean(result) && step.id !== mode} onClick={() => chooseMode(step.id)}>{step.label}</button>)}
            </div>
            <div className="character-lab-prompt">
              {mode !== "memory" && <span className="character-lab-prompt-hanzi" lang="zh-CN">{current.hanzi}</span>}
              <strong>{current.meaning}</strong>
              {mode === "memory" && <span>{current.pinyin}</span>}
            </div>
            <p>{currentMode.instructions}</p>
            {mode !== "memory" && <SyllableBreakdown pinyin={current.pinyin} />}
            {mode !== "memory" && <CharacterScriptComparison key={current.id} character={current} word={drill?.word} onOpen={stopPracticeAudio} />}
          </div>
          <div className="character-lab-pad-panel">
            <div inert={Boolean(result)}>
              {mode !== "memory" && <BoardReading pinyin={current.pinyin} recording={boardAudio}
                playing={practicePlaying} error={audioError}
                onPress={() => boardAudio && pronounce(boardAudio.text, boardAudio.pinyin, boardAudio.url)} />}
              <CharacterPracticePad
                key={`${current.id}:${mode}`}
                character={current}
                mode={mode}
                managedFlow
                caption={boardRadical && <p className="character-board-radical">Radical <strong lang="zh-Hans">{boardRadical}</strong></p>}
                onAvailabilityChange={setCanGrade}
                onComplete={({ misses, assisted, graded }) => {
                  if (mode !== "memory") return;
                  finish(!graded ? "ungraded" : assisted || misses > 0 ? "assisted" : "unaided", graded ? misses : undefined);
                }}
              />
            </div>
          </div>
          <div className="character-lab-panel character-lab-practice-actions">
            {result ? <>
              <div className="character-lab-feedback" role="status" ref={feedbackRef} tabIndex={-1}>
                <strong>{OUTCOME_TEXT[result.outcome]}</strong>
                <p>{result.outcome === "unaided" ? "You wrote it without hints. It’ll come back for review."
                  : result.outcome === "assisted" ? "You used a hint or retried a stroke. Try this character again at the end."
                    : result.outcome === "missed" ? "This character is ready to retry at the end."
                      : "This practice didn’t count toward writing progress."}</p>
              </div>
              <button type="button" className="character-lab-primary" onClick={nextCard}>
                {index + 1 < session.length ? "Next character" : "See session results"}
              </button>
            </> : <div className="character-lab-actions">
              {mode !== "memory" ? <button type="button" className="character-lab-primary" onClick={() => chooseMode(mode === "watch" ? "trace" : "memory")}>
                {mode === "watch" ? "Continue to tracing" : "Try from memory"}
              </button> : <button type="button" className="character-lab-secondary" onClick={() => finish(canGrade ? "missed" : "ungraded")}>
                {canGrade ? "Review this later" : "Continue without a score"}
              </button>}
            </div>}
          </div>
        </div>
      </section>}

      {view === "summary" && <section className="character-lab-panel character-lab-summary">
        <p className="character-lab-kicker">Session complete</p>
        <h2 ref={viewHeading} tabIndex={-1}>{written > 0 ? `${written} written unaided` : "Writing session finished"}</h2>
        <p>{retryIds.length ? `${retryIds.length} ${retryIds.length === 1 ? "character is" : "characters are"} ready for another try.`
          : ungraded === results.length ? "No scores were recorded for this session." : "No characters need an immediate retry."}</p>
        <ul className="character-lab-results">
          {results.map(item => {
            const entry = scopedById.get(item.id);
            return <li key={item.id}>
              <span className="character-lab-glyph" lang="zh-CN">{entry?.hanzi}</span>
              <span>{entry?.meaning} <small>{entry?.pinyin}</small></span>
              <strong>{OUTCOME_TEXT[item.outcome]}</strong>
            </li>;
          })}
        </ul>
        <div className="character-lab-actions">
          {retryIds.length > 0 && <button type="button" className="character-lab-primary" onClick={() => start(retryIds)}>Retry missed or assisted characters</button>}
          {drill
            ? <Link className="character-lab-secondary" href={lessonReturnHref(drill)} prefetch={false}>Back to lesson</Link>
            : <button type="button" className="character-lab-secondary" onClick={() => setView("home")}>Back to Character Lab</button>}
        </div>
      </section>}
    </div>
  );
}

function BoardReading({pinyin, recording, playing, error, onPress}: {
  pinyin: string; recording?: PracticeRecording; playing: boolean; error: boolean; onPress: () => void;
}) {
  const showPinyin = useCharacterPinyin();
  if (!showPinyin && !recording) return null;
  return <div className="character-board-heading">
    <div className="character-board-reading">
      {showPinyin && <strong lang="zh-Latn-pinyin">{pinyin}</strong>}
      {recording && <button type="button" className="character-lab-audio" onClick={onPress}
        aria-label={(playing ? "Stop " : "Hear ") + recording.text + " in Mandarin"}>
        {playing ? <Square aria-hidden="true" size={15} fill="currentColor" /> : <Volume2 aria-hidden="true" size={18} />}
      </button>}
      {recording?.word && <span className="character-board-word">In <span lang="zh-Hans">{recording.text}</span></span>}
    </div>
    {error && <p className="character-board-error" role="status">Couldn’t play the recording. Try again.</p>}
  </div>;
}
