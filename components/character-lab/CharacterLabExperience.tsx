"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { WebScreenSkeleton } from "@/components/ui/WebScreenSkeleton";
import { SelectField } from "@/components/ui/SelectField";
import type { CharacterLabEntry, CharacterLabLevel } from "@/lib/character-lab-corpus";
import {
  createCharacterWritingSession,
  getWritingRetryIds,
  isWritingReviewDue,
  type CharacterWritingOutcome,
} from "@/lib/character-lab-progress";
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

const normalizeSearch = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();

export function CharacterLabExperience({ catalogue, levelOrder, initialLevel = 1, initialLesson, userId, syncEnabled }: {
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
      return item?.levels.includes(level) ? [item] : [];
    });
  }, [catalogue, catalogueById, level, levelOrder]);
  const lessons = useMemo(() => [...new Map(levelEntries.flatMap(item =>
    item.lessons.filter(lesson => lesson.level === level).map(lesson => [lesson.slug, lesson] as const)
  )).values()].sort((a, b) => a.number - b.number), [level, levelEntries]);
  const [scope, setScope] = useState(initialLesson ?? "");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>("home");
  const [session, setSession] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<Mode>("watch");
  const [result, setResult] = useState<Result | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [canGrade, setCanGrade] = useState(false);
  const [now, setNow] = useState(0);
  const { progress, progressRef, ready, status, recordOutcome, hasUndurableChanges, legacyConflict, syncDelayed } = useCharacterWritingSync(userId, syncEnabled);
  const resultRef = useRef<Result | null>(null);
  const viewHeading = useRef<HTMLHeadingElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const previousView = useRef<View>("home");
  const scopedEntries = useMemo(() => levelEntries.filter(item => !scope || item.lessonSlugs.includes(scope))
    .map(item => characterInLesson(item, scope, level)), [levelEntries, scope, level]);
  const scopedById = useMemo(() => new Map(scopedEntries.map(item=>[item.id,item])),[scopedEntries]);
  const scopeIds = useMemo(() => scopedEntries.map(item => item.id), [scopedEntries]);
  const dueCount = scopeIds.filter(id => isWritingReviewDue(progress[id], now)).length;
  const practisedCount = scopeIds.filter(id => Boolean(progress[id])).length;
  const newCount = scopeIds.length - practisedCount;
  const sessionPreview = createCharacterWritingSession(scopeIds, progress, now);
  const term = normalizeSearch(query);
  const visibleEntries = scopedEntries.filter(item =>
    !term || normalizeSearch(`${item.hanzi} ${item.pinyin} ${item.meaning}`).includes(term));
  const activeLesson = lessons.find(lesson => lesson.slug === scope);
  const current = scopedById.get(session[index]);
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

  function openCard(id: string, cardIndex: number) {
    resultRef.current = null;
    setResult(null);
    setCanGrade(false);
    setIndex(cardIndex);
    setMode(progressRef.current[id] ? "memory" : "watch");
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
            <p className="character-lab-kicker">HSK {level} · {lessons.length} {lessons.length === 1 ? "lesson" : "lessons"}</p>
            <h2 id="character-lab-browse-title">Browse characters</h2>
            <p>See each character in a phrase. Choose a card to practise writing it.</p>
          </div>
          <div className="character-lab-filters">
            <SelectField
              label="HSK level"
              name="level"
              value={String(level)}
              options={[{ value: "1", label: "HSK 1" }, { value: "2", label: "HSK 2" }]}
              onValueChange={value => {
                const next = value === "1" ? 1 : value === "2" ? 2 : null;
                if (next && next !== level) { setLevel(next); setScope(""); }
              }}
            />
            <SelectField
              label="Lesson"
              name="lesson"
              value={scope}
              onValueChange={setScope}
              options={[{ value: "", label: `All HSK ${level} lessons` }, ...lessons.map(lesson => ({
                value: lesson.slug, label: `${lesson.number}. ${lesson.title}`,
              }))]}
            />
            <label className="character-lab-search">Search characters
              <input type="search" value={query} placeholder="Hanzi, pinyin, or meaning" onChange={event => setQuery(event.target.value)} />
            </label>
          </div>
          <p className="character-lab-count" role="status" aria-atomic="true">
            Showing <strong>{visibleEntries.length}{term && ` of ${scopedEntries.length}`} {scopedEntries.length === 1 ? "character" : "characters"}</strong>
            {activeLesson ? ` in ${activeLesson.title}.` : ` across all HSK ${level} lessons.`}
          </p>
          {visibleEntries.length ? <div className="character-lab-tiles">
            {visibleEntries.map(item => {
              const saved = progress[item.id];
              const label = isWritingReviewDue(saved, now) ? "Due for review" : saved ? "Practised" : "New";
              return <CharacterBrowseCard key={item.id} character={item} progressLabel={label}
                disabled={!ready} onPractise={() => start([item.id])} />;
            })}
          </div> : <p className="character-lab-notice">No matches. Try another search or choose a different lesson.</p>}
        </section>
      </>}

      {view === "practice" && current && <section aria-labelledby="character-lab-practice-heading">
        <div className="character-lab-session-top">
          <button type="button" className="character-lab-text-button" onClick={() => setView("home")}>← Character Lab</button>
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
              <span>{current.pinyin}</span>
            </div>
            <p>{currentMode.instructions}</p>
          </div>
          <div className="character-lab-pad-panel">
            <div inert={Boolean(result)}>
              <CharacterPracticePad
                key={`${current.id}:${mode}`}
                character={current}
                mode={mode}
                managedFlow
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
          <button type="button" className="character-lab-secondary" onClick={() => setView("home")}>Back to Character Lab</button>
        </div>
      </section>}
    </div>
  );
}
