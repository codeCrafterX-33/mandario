"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Volume2,
  RotateCw,
  CheckCircle2,
  Sparkles,
  Search,
  Bookmark,
  Clock3,
} from "lucide-react";
import {
  getVocabularyReviewSchedule, selectVocabularyStudyDeck, vocabularyMasteryLabel, type VocabularyStudyFilter,
} from "@/lib/vocabulary-study-view";
import type { CourseLessonDeck } from "@/lib/course-vocabulary";
import type { CourseTrackId } from "@/lib/chinese-course";
import { hskTrackIds } from "@/lib/chinese-course-types";
import {
  buildVocabularyQuizOptions,
  resolveSelectedQuizAnswer,
  type QuizAnswerSelection,
} from "@/lib/vocabulary-quiz";
import { SelectField } from "@/components/ui/SelectField";
import { LaoshiMascot } from "@/components/mascot/LaoshiMascot";
import { LaoshiMessage } from "@/components/mascot/LaoshiMessage";
import { VocabularyFlashcardCarousel } from "./VocabularyFlashcardCarousel";
import { themeForLevel } from "./vocabulary-theme";
import "./vocab-deck.css";

export type VocabEntry = {
  id: string;
  hskLevel: number;
  hanzi: string;
  pinyin: string;
  english: string;
  partOfSpeech: string | null;
  exampleHanzi: string | null;
  examplePinyin: string | null;
  exampleEnglish: string | null;
  audioUrl: string | null;
  trackId?: string | null;
  lessonNumber?: number | null;
  lessonSlug?: string | null;
  lessonTitle?: string | null;
  orderIndex?: number;
};

const DECK_PAGE_SIZE = 12;
const STUDY_FILTERS: ReadonlyArray<{ id: VocabularyStudyFilter; label: string }> = [
  { id: "all", label: "All words" },
  { id: "due", label: "Due" },
  { id: "saved", label: "Saved" },
  { id: "new", label: "New" },
];
const LESSON_DECK_OPTIONS = [
  { id: "all", label: "All decks" },
  ...hskTrackIds.map(id => ({ id, label: `HSK ${id.slice(-1)} lessons` })),
  { id: "elementary-1", label: "Elementary I lessons" },
] as const;

type VocabularyStudioProps = {
  fixedLevel?: number;
  initialTrack?: CourseTrackId;
  initialLesson?: number;
  lessonDecks?: Record<CourseTrackId, CourseLessonDeck[]>;
  items: VocabEntry[];
  initialMastery: Record<string, number>;
  initialReviewAt: Record<string, number>;
  initialReviewTime: number;
  initialStudyFilter: VocabularyStudyFilter;
  isSignedIn: boolean;
  savedHanzi?: string[];
};

function handleTiltMove(e: React.MouseEvent<HTMLElement>, applyTilt = true) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const px = (e.clientX - rect.left) / rect.width;
  const py = (e.clientY - rect.top) / rect.height;
  el.style.setProperty("--mx", `${Math.round(px * 100)}%`);
  el.style.setProperty("--my", `${Math.round(py * 100)}%`);

  if (applyTilt) {
    const rx = (0.5 - py) * 9;
    const ry = (px - 0.5) * 9;
    el.classList.add("hovering");
    el.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
    el.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
    el.style.setProperty("--ty", "-2px");
  }
}

function handleTiltLeave(e: React.MouseEvent<HTMLElement>) {
  const el = e.currentTarget;
  el.classList.remove("hovering");
  el.style.setProperty("--rx", "0deg");
  el.style.setProperty("--ry", "0deg");
  el.style.setProperty("--ty", "0px");
  el.style.setProperty("--mx", "50%");
  el.style.setProperty("--my", "50%");
}

export function VocabularyStudio({
  fixedLevel,
  initialLesson,
  initialMastery,
  initialReviewAt,
  initialReviewTime,
  initialStudyFilter,
  initialTrack,
  isSignedIn,
  savedHanzi,
  items,
  lessonDecks,
}: VocabularyStudioProps) {
  const [selectedLevel, setSelectedLevel] = useState<number | "all">(fixedLevel ?? "all");
  const [selectedTrack, setSelectedTrack] = useState<CourseTrackId | "all">(
    initialTrack ?? "all",
  );
  const [selectedLesson, setSelectedLesson] = useState<number | "all">(
    initialLesson ?? "all",
  );
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"flashcards" | "quiz">("flashcards");
  const [showPinyin, setShowPinyin] = useState(true);
  const [cardIndex, setCardIndex] = useState(0);
  const [deckPage, setDeckPage] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [mastery, setMastery] = useState<Record<string, number>>(initialMastery);
  const [reviewAtById, setReviewAtById] = useState(initialReviewAt);
  const [reviewTime, setReviewTime] = useState(initialReviewTime);
  const { dueIds, nextDueAt } = useMemo(
    () => getVocabularyReviewSchedule(reviewAtById, reviewTime),
    [reviewAtById, reviewTime],
  );
  useEffect(() => {
    const updateClock = () => setReviewTime(Date.now());
    updateClock();
    window.addEventListener("focus", updateClock);
    document.addEventListener("visibilitychange", updateClock);
    return () => {
      window.removeEventListener("focus", updateClock);
      document.removeEventListener("visibilitychange", updateClock);
    };
  }, []);
  useEffect(() => {
    if (nextDueAt === null) return;
    const delay = Math.min(2_147_483_647, Math.max(1, nextDueAt - Date.now()));
    const timer = window.setTimeout(() => setReviewTime(Date.now()), delay);
    return () => window.clearTimeout(timer);
  }, [nextDueAt, reviewTime]);
  const [studyFilter, setStudyFilter] = useState<VocabularyStudyFilter>(initialStudyFilter);
  const [savedWords, setSavedWords] = useState(() => new Set(savedHanzi));
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizRound, setQuizRound] = useState(0);
  const [quizSelection, setQuizSelection] = useState<QuizAnswerSelection | null>(null);

  const filterOptions = useMemo(() => ({
    selectedLevel, selectedTrack, selectedLesson, query,
  }), [selectedLevel, selectedTrack, selectedLesson, query]);
  const studyProgress = useMemo(() => ({ mastery, dueIds, savedWords }), [mastery, dueIds, savedWords]);

  const filtered = useMemo(() => selectVocabularyStudyDeck(items, filterOptions, studyFilter, studyProgress),
    [items, studyFilter, studyProgress, filterOptions]);
  const browseScope = useMemo(() => ({ ...filterOptions, query: "" }), [filterOptions]);
  const dueCount = useMemo(() => selectVocabularyStudyDeck(items, browseScope, "due", studyProgress).length,
    [items, studyProgress, browseScope]);
  const hasNewWords = useMemo(() => selectVocabularyStudyDeck(items, browseScope, "new", studyProgress).length > 0,
    [items, studyProgress, browseScope]);

  const activeTrackDecks =
    selectedTrack !== "all" && lessonDecks ? lessonDecks[selectedTrack] : [];
  const activeLessonMeta =
    selectedTrack !== "all" && selectedLesson !== "all"
      ? activeTrackDecks.find((d) => d.number === selectedLesson) ?? null
      : null;

  const activeCardIndex = Math.min(cardIndex, Math.max(0, filtered.length - 1));
  const activeQuizIndex = Math.min(quizIndex, Math.max(0, filtered.length - 1));
  const deckPageCount = Math.ceil(filtered.length / DECK_PAGE_SIZE);
  const currentDeckPage = Math.min(deckPage, Math.max(0, deckPageCount - 1));
  const deckStart = currentDeckPage * DECK_PAGE_SIZE;

  useEffect(() => {
    setDeckPage(Math.floor(activeCardIndex / DECK_PAGE_SIZE));
  }, [activeCardIndex]);

  const currentCard = filtered[activeCardIndex] ?? null;
  const [savingWord, setSavingWord] = useState(false);
  const [wordSaveError, setWordSaveError] = useState("");
  const wordKey = currentCard?.hanzi.trim().slice(0, 32) ?? "";
  const isWordSaved = savedWords.has(wordKey);

  async function toggleWordSave(card: VocabEntry) {
    const key = card.hanzi.trim().slice(0, 32);
    const action = savedWords.has(key) ? "remove" : "save";
    setSavingWord(true);
    setWordSaveError("");
    try {
      const response = await fetch("/api/learn/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "word", action, word: { hanzi: key, pinyin: card.pinyin, meaning: card.english } }),
        keepalive: true,
      });
      const result = await response.json();
      if (!response.ok || !result.synced) throw new Error(result.error || "Could not update your Word Bank. Try again.");
      if (studyFilter === "saved" && action === "remove") setIsFlipped(false);
      setSavedWords(previous => {
        const next = new Set(previous);
        if (action === "save") next.add(key);
        else next.delete(key);
        return next;
      });
    } catch {
      setWordSaveError("Could not update your Word Bank. Try again.");
    } finally {
      setSavingWord(false);
    }
  }

  const activeCardTheme = currentCard ? themeForLevel(currentCard.hskLevel) : themeForLevel(1);
  // Keep the answered quiz card on screen after a successful review removes it
  // from Due or New. The next card is chosen only when the learner moves on.
  const quizPrompt = (quizSelection && items.find(item => item.id === quizSelection.promptId))
    || filtered[activeQuizIndex] || null;
  const quizTheme = quizPrompt ? themeForLevel(quizPrompt.hskLevel) : themeForLevel(1);
  const selectedQuizAnswer = resolveSelectedQuizAnswer(quizSelection, quizPrompt?.id);

  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const playbackTokenRef = useRef(0);
  const revealButtonRef = useRef<HTMLButtonElement>(null);
  const flashcardStageRef = useRef<HTMLDivElement>(null);

  const stopAudio = useCallback(() => {
    playbackTokenRef.current += 1;
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.currentTime = 0;
      activeAudioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  useEffect(() => {
    stopAudio();
    return () => stopAudio();
  }, [currentCard?.id, mode, quizPrompt?.id, stopAudio]);

  const speakChinese = useCallback(
    (text: string, audioUrl?: string | null) => {
      if (typeof window === "undefined") return;
      stopAudio();
      const token = playbackTokenRef.current;

      const speakFallback = () => {
        if (playbackTokenRef.current !== token) return;
        if (!("speechSynthesis" in window)) return;
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = "zh-CN";
        utterance.rate = 0.9;
        window.speechSynthesis.speak(utterance);
      };

      if (audioUrl) {
        const audio = new Audio(audioUrl);
        activeAudioRef.current = audio;
        audio.onended = () => {
          if (activeAudioRef.current === audio) {
            activeAudioRef.current = null;
          }
        };
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === "function") {
          void playPromise.catch(() => {
            if (activeAudioRef.current === audio) {
              activeAudioRef.current = null;
            }
            if (playbackTokenRef.current !== token) return;
            speakFallback();
          });
        }
        return;
      }

      speakFallback();
    },
    [stopAudio],
  );

  const [progressSaveState, setProgressSaveState] = useState<'idle' | 'saving' | 'saved' | 'error' | 'recovered'>('idle');
  type PendingReview = { vocabularyId: string; correct: boolean; mayHaveReachedServer: boolean };
  const pendingReview = useRef<PendingReview | null>(null);
  const progressBusy = useRef(false);
  const progressBlocked = progressSaveState === 'saving' || progressSaveState === 'error';
  useEffect(() => {
    if (!progressBlocked) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [progressBlocked]);

  function updateDue(vocabularyId: string, nextReviewAt: string | null | undefined) {
    if (nextReviewAt === undefined) return;
    const instant = typeof nextReviewAt === "string" ? Date.parse(nextReviewAt) : NaN;
    setReviewAtById(previous => {
      if (Number.isFinite(instant)) return { ...previous, [vocabularyId]: instant };
      if (!Object.hasOwn(previous, vocabularyId)) return previous;
      const next = { ...previous };
      delete next[vocabularyId];
      return next;
    });
    setReviewTime(Date.now());
  }

  async function sendReview(review: PendingReview) {
    if (progressBusy.current) return;
    if (navigator.onLine === false) {
      setProgressSaveState('error');
      return;
    }
    progressBusy.current = true;
    setProgressSaveState('saving');
    try {
      // Once fetch starts, even a failed response cannot tell us if the server committed.
      review.mayHaveReachedServer = true;
      const response = await fetch("/api/vocabulary/progress", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vocabularyId: review.vocabularyId, correct: review.correct }), keepalive: true,
      });
      const body = await response.json();
      if (!response.ok || !Number.isInteger(body.progress?.masteryLevel)) throw new Error('Save failed');
      setMastery(prev => ({ ...prev, [review.vocabularyId]: body.progress.masteryLevel }));
      updateDue(review.vocabularyId, body.progress.nextReviewAt);
      pendingReview.current = null;
      setProgressSaveState('saved');
    } catch {
      setProgressSaveState('error');
    } finally {
      progressBusy.current = false;
    }
  }

  function recordProgress(vocabularyId: string, correct: boolean) {
    if (pendingReview.current || progressBusy.current) return false;
    if (!isSignedIn) {
      setMastery(prev => ({ ...prev, [vocabularyId]: correct ? Math.min((prev[vocabularyId] ?? 0) + 1, 5) : 0 }));
      return true;
    }
    const review = { vocabularyId, correct, mayHaveReachedServer: false };
    pendingReview.current = review;
    void sendReview(review);
    return true;
  }

  async function recoverProgress() {
    const review = pendingReview.current;
    if (!review || progressBusy.current) return;
    if (!review.mayHaveReachedServer) {
      await sendReview(review);
      return;
    }
    progressBusy.current = true;
    setProgressSaveState('saving');
    try {
      const params = new URLSearchParams({ vocabularyId: review.vocabularyId });
      const response = await fetch(`/api/vocabulary/progress?${params}`, { cache: "no-store" });
      const body = await response.json();
      if (!response.ok || (body.masteryLevel !== null && !Number.isInteger(body.masteryLevel))) throw new Error('Check failed');
      setMastery(prev => {
        if (body.masteryLevel !== null) return { ...prev, [review.vocabularyId]: body.masteryLevel };
        const next = { ...prev };
        delete next[review.vocabularyId];
        return next;
      });
      updateDue(review.vocabularyId, body.nextReviewAt);
      pendingReview.current = null;
      setProgressSaveState('recovered');
    } catch {
      setProgressSaveState('error');
    } finally {
      progressBusy.current = false;
    }
  }

  const trackLevel = selectedTrack.startsWith("hsk-") ? Number(selectedTrack.slice(4)) : undefined;
  const displayedLevel = selectedTrack === "elementary-1" ? selectedTrack : String(trackLevel ?? selectedLevel);
  const levelOptions = fixedLevel
    ? [fixedLevel]
    : [...new Set([...items.map(item => item.hskLevel), ...(trackLevel ? [trackLevel] : [])])].sort((a, b) => a - b);
  const deckOptions = LESSON_DECK_OPTIONS.filter(({ id }) =>
    !fixedLevel || id === "all" || id === `hsk-${fixedLevel}` || (fixedLevel === 1 && id === "elementary-1"),
  );

  function resetStudySelection() {
    setCardIndex(0);
    setDeckPage(0);
    setQuizIndex(0);
    setIsFlipped(false);
    setQuizSelection(null);
  }

  function startReview(filter: VocabularyStudyFilter, goToCard = false) {
    setQuery("");
    setMode("flashcards");
    setStudyFilter(filter);
    resetStudySelection();
    if (goToCard) {
      window.requestAnimationFrame(() => {
        const stage = flashcardStageRef.current;
        if (!stage) return;
        stage.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
          block: "start",
        });
        stage.focus({ preventScroll: true });
      });
    }
  }

  function rateCard(correct: boolean) {
    if (!currentCard || !recordProgress(currentCard.id, correct)) return;
    revealButtonRef.current?.focus({ preventScroll: true });
    setIsFlipped(false);
    // Due and New remove the rated card once the saved progress comes back.
    // Stay at its position so the next item moves into view instead of being skipped.
    const changesMembership = studyFilter === "due" || studyFilter === "new";
    setCardIndex(changesMembership ? activeCardIndex : (activeCardIndex + 1) % filtered.length);
  }

  const quizState = useMemo(
    () => buildVocabularyQuizOptions(quizPrompt, filtered, items, quizRound),
    [filtered, items, quizPrompt, quizRound],
  );

  return (
    <section className="vocab-studio mt-5 space-y-5">
      {progressSaveState === 'saving' && <p role="status">Saving vocabulary progress…</p>}
      {progressSaveState === 'saved' && <p role="status">Vocabulary progress saved to your account.</p>}
      {progressSaveState === 'recovered' && <p role="status">Saved progress checked. The previous answer may not have been recorded. You can continue now.</p>}
      {progressSaveState === 'error' && <p role="alert">
        {pendingReview.current?.mayHaveReachedServer ? "We couldn’t confirm your last answer. Check saved progress before continuing." : "You’re offline. Reconnect to save your answer."}{" "}
        <button type="button" className="font-semibold underline" onClick={() => void recoverProgress()}>
          {pendingReview.current?.mayHaveReachedServer ? "Check saved progress" : "Retry saving answer"}
        </button>
      </p>}
      <div className="vocab-study-header">
        <div className="flex flex-wrap items-center gap-2.5">
          {dueCount > 0 ? (
            <button type="button" className="vocab-review-primary" onClick={() => startReview("due", true)}>
              <Clock3 size={17} aria-hidden="true" />
              Review due words <span>{dueCount}</span>
            </button>
          ) : hasNewWords ? (
            <button type="button" className="vocab-review-primary" onClick={() => startReview("new", true)}>
              <Sparkles size={17} aria-hidden="true" /> Study new words
            </button>
          ) : null}
          <button type="button" className="vocab-review-secondary" onClick={() => startReview("all")}>Browse vocabulary</button>
        </div>
        {(isSignedIn || savedHanzi) && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {savedHanzi && (
              <Link href="/vocabulary/word-bank" prefetch={false} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-ink underline underline-offset-4">
                <Bookmark size={16} aria-hidden="true" /> My Word Bank ({savedWords.size} saved)
              </Link>
            )}
            {isSignedIn && (
              <Link href="/vocabulary/progress" prefetch={false} className="vocab-review-secondary">
                Check progress
              </Link>
            )}
          </div>
        )}
      </div>

      <div className="vocab-studio-controls space-y-3 rounded-3xl border border-zinc-200 bg-white p-4 shadow-sm">
        <div className="vocab-studio-toolbar">
          <label className="vocab-studio-search relative">
            <span className="sr-only">Search vocabulary</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" aria-hidden="true" size={17} />
            <input
              className="vocab-studio-search-input w-full rounded-full border border-zinc-200 bg-paper py-2.5 pl-10 pr-4 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermilion-500"
              onChange={event => {
                setQuery(event.target.value);
                resetStudySelection();
              }}
              placeholder="Search hanzi, pinyin, or English"
              type="search"
              value={query}
            />
          </label>
          <div className="vocab-study-modes flex flex-wrap items-center gap-2">
            <button
              aria-pressed={showPinyin}
              className="min-h-10 rounded-full border border-zinc-200 px-3.5 py-1.5 text-sm font-bold text-zinc-700"
              onClick={() => setShowPinyin(prev => !prev)}
              type="button"
            >
              Pinyin: {showPinyin ? "On" : "Off"}
            </button>
            <div aria-label="Study mode" role="group" className="flex rounded-full bg-zinc-100 p-1">
              <button
                aria-pressed={mode === "flashcards"}
                className={`min-h-8 rounded-full px-3 py-1 text-sm font-bold transition ${mode === "flashcards" ? "bg-white text-ink shadow-sm" : "text-zinc-600"}`}
                onClick={() => setMode("flashcards")}
                type="button"
              >Flashcards</button>
              <button
                aria-pressed={mode === "quiz"}
                className={`min-h-8 rounded-full px-3 py-1 text-sm font-bold transition ${mode === "quiz" ? "bg-white text-ink shadow-sm" : "text-zinc-600"}`}
                onClick={() => {
                  setMode("quiz");
                  setQuizSelection(null);
                }}
                type="button"
              >Quick Quiz</button>
            </div>
          </div>
        </div>
        <div className="vocab-review-filters" aria-label="Filter by study status" role="group">
          {STUDY_FILTERS.filter(filter => filter.id !== "saved" || savedHanzi).map(({ id, label }) => (
            <button key={id} type="button" className="vocab-review-chip" aria-pressed={studyFilter === id}
              onClick={() => {
                setStudyFilter(id);
                resetStudySelection();
              }}>
              {label}
            </button>
          ))}
        </div>

        <div className="vocab-studio-filters border-t border-zinc-100 pt-3">
          <SelectField
            label="Level"
            name="level"
            value={displayedLevel}
            options={[
              ...(!fixedLevel ? [{ value: "all", label: "All levels" }] : []),
              ...levelOptions.map(level => ({ value: String(level), label: `HSK ${level}` })),
              ...(selectedTrack === "elementary-1" ? [{ value: "elementary-1", label: "Elementary I" }] : []),
            ]}
            onValueChange={value => {
              if (value === displayedLevel) return;
              setSelectedLevel(value === "all" ? "all" : Number(value));
              setSelectedTrack("all");
              setSelectedLesson("all");
              resetStudySelection();
            }}
          />

          {lessonDecks && (
            <SelectField
              label="Lesson deck"
              name="deck"
              value={selectedTrack}
              options={deckOptions.map(({ id, label }) => ({ value: id, label }))}
              onValueChange={value => {
                const track = LESSON_DECK_OPTIONS.find(option => option.id === value)?.id;
                if (!track) return;
                setSelectedTrack(track);
                setSelectedLesson("all");
                if (track !== "all") setSelectedLevel("all");
                else if (fixedLevel) setSelectedLevel(fixedLevel);
                resetStudySelection();
              }}
            />
          )}

          {activeTrackDecks.length > 0 && (
            <SelectField
              label="Lesson"
              name="lesson"
              value={String(selectedLesson)}
              options={[
                { value: "all", label: "All lessons" },
                ...activeTrackDecks.map(deck => ({ value: String(deck.number), label: `${deck.number}. ${deck.title}` })),
              ]}
              onValueChange={value => {
                setSelectedLesson(value === "all" ? "all" : Number(value));
                resetStudySelection();
              }}
            />
          )}
        </div>
        {activeLessonMeta && (
          <p className="text-xs text-zinc-600">{activeLessonMeta.chinese} · {filtered.length} words</p>
        )}
      </div>

      {filtered.length === 0 && !(mode === "quiz" && quizSelection && quizPrompt) ? (
        <LaoshiMessage>
          <p>
            {query.trim() ? "No words match your search. Try another spelling or clear the search."
              : studyFilter === "due" ? "You’re caught up on reviews in this deck."
                : studyFilter === "saved" ? "No saved words in this deck yet. Save a word to find it here."
                  : studyFilter === "new" ? "You’ve practised every word in this deck."
                    : "There are no flashcards in this view. Try choosing another level or lesson."}
          </p>
          {studyFilter !== "all" && !query.trim() && (
            <button className="mt-2 font-bold underline" type="button" onClick={() => startReview("all")}>
              Browse all words
            </button>
          )}
        </LaoshiMessage>
      ) : mode === "flashcards" && currentCard ? (
        <div className="space-y-10">
          <div className="vocab-carousel-study" ref={flashcardStageRef} tabIndex={-1}>
            <VocabularyFlashcardCarousel
              activeIndex={activeCardIndex}
              isFlipped={isFlipped}
              items={filtered}
              onFlip={() => setIsFlipped((prev) => !prev)}
              onSelect={(index) => {
                setCardIndex(index);
                setIsFlipped(false);
              }}
              showPinyin={showPinyin}
            />

            <div className="vocab-carousel-toolbar">
              <div className="vocab-carousel-navigation">
                <button
                  aria-label="Previous flashcard"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-zinc-200 bg-white text-ink transition hover:bg-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermilion-500"
                  onClick={() => {
                    setIsFlipped(false);
                    setCardIndex((activeCardIndex - 1 + filtered.length) % filtered.length);
                  }}
                  type="button"
                >
                  <ArrowLeft size={17} />
                </button>
                <span aria-live="polite" className="min-w-28 text-center text-xs font-bold text-zinc-600" role="status">
                  Card {activeCardIndex + 1} / {filtered.length} · {vocabularyMasteryLabel(mastery[currentCard.id])}
                </span>
                <button
                  aria-label="Next flashcard"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-zinc-200 bg-white text-ink transition hover:bg-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermilion-500"
                  onClick={() => {
                    setIsFlipped(false);
                    setCardIndex((activeCardIndex + 1) % filtered.length);
                  }}
                  type="button"
                >
                  <ArrowRight size={17} />
                </button>
              </div>

              <div aria-label="Flashcard actions" className="vocab-carousel-actions" role="group">
                <button
                  className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-4 py-2.5 text-sm font-bold text-ink transition hover:bg-zinc-100"
                  onClick={() => speakChinese(currentCard.hanzi, currentCard.audioUrl)}
                  type="button"
                >
                  <Volume2 size={15} />
                  Listen
                </button>
                <button
                  className="vocab-carousel-reveal inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold"
                  aria-pressed={isFlipped}
                  aria-label={isFlipped ? "Hide meaning" : "Reveal meaning"}
                  onClick={() => setIsFlipped((prev) => !prev)}
                  ref={revealButtonRef}
                  type="button"
                >
                  <RotateCw size={15} />
                  <span className="max-sm:hidden">{isFlipped ? "Hide Meaning" : "Reveal Meaning"}</span>
                  <span className="sm:hidden">{isFlipped ? "Hide" : "Reveal"}</span>
                </button>
                {savedHanzi && (
                  <button
                    type="button"
                    aria-label={`${isWordSaved ? "Remove" : "Save"} ${currentCard.hanzi} ${isWordSaved ? "from" : "to"} My Word Bank`}
                    aria-pressed={isWordSaved}
                    disabled={savingWord}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-zinc-200 bg-white px-4 py-2.5 text-sm font-bold text-ink hover:bg-zinc-100 aria-pressed:border-teal-700 aria-pressed:bg-teal-50 disabled:opacity-60"
                    onClick={() => void toggleWordSave(currentCard)}
                  >
                    <Bookmark size={15} fill={isWordSaved ? "currentColor" : "none"} aria-hidden="true" />
                    <span className="max-sm:hidden">{savingWord ? "Updating…" : isWordSaved ? "Saved" : "Save word"}</span>
                    <span className="sm:hidden">{savingWord ? "Saving…" : isWordSaved ? "Saved" : "Save"}</span>
                  </button>
                )}
              </div>
            </div>

            <p className="sr-only" role="status">{isFlipped ? `Meaning: ${currentCard.english}` : ""}</p>
            {wordSaveError && <p role="alert" className="text-sm text-red-800">{wordSaveError}</p>}
            {isFlipped && <div className="vocab-carousel-grading" role="group" aria-label="Rate your recall">
              <span className="vocab-carousel-grade-label" aria-hidden="true">Rate your recall</span>
              <button
                className="rounded-full border border-zinc-200 bg-white px-4 py-2.5 text-sm font-bold text-zinc-700 transition hover:bg-zinc-100"
                disabled={progressBlocked}
                onClick={() => rateCard(false)}
                type="button"
              >
                Still learning
              </button>
              <button
                className="inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-extrabold text-slate-900 transition hover:opacity-90"
                disabled={progressBlocked}
                onClick={() => rateCard(true)}
                style={{ backgroundColor: activeCardTheme.accent }}
                type="button"
              >
                <CheckCircle2 size={15} />
                I remembered this
              </button>
            </div>}
          </div>

          <div className="vocab-library">
            <div className="vocab-library-heading">
              <div>
                <p className="vocab-library-eyebrow">YOUR WORD COLLECTION</p>
                <h2>Vocabulary deck <span>{filtered.length}</span></h2>
              </div>
              <p>{filtered.filter((item) => Object.hasOwn(mastery, item.id)).length} practiced · Select a word to study</p>
            </div>
            <div className="vocab-library-list">
              {filtered.slice(deckStart, deckStart + DECK_PAGE_SIZE).map((item, pageIndex) => {
                const index = deckStart + pageIndex;
                const selected = item.id === currentCard.id;
                const progress = mastery[item.id] ?? 0;
                return (
                  <button
                    aria-current={selected ? "true" : undefined}
                    className={"vocab-library-word" + (selected ? " is-active" : "")}
                    key={item.id}
                    onClick={() => {
                      setCardIndex(index);
                      setIsFlipped(false);
                      document.querySelector(".vocab-carousel-study")?.scrollIntoView({
                        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
                        block: "start",
                      });
                    }}
                    type="button"
                  >
                    <span className="vocab-library-number">{String(index + 1).padStart(2, "0")}</span>
                    <span className="vocab-library-character">{item.hanzi}</span>
                    <span className="vocab-library-translation">
                      {showPinyin ? <span className="vocab-library-pronunciation">{item.pinyin}</span> : null}
                      <span>{item.english}</span>
                    </span>
                    <span className="vocab-library-level">HSK {item.hskLevel}</span>
                    <span className="vocab-library-mastery">
                      <span className="vocab-library-mastery-label">{vocabularyMasteryLabel(mastery[item.id])}</span>
                      <span aria-hidden="true" className="vocab-library-progress">
                        {[1, 2, 3, 4, 5].map((step) => <i className={progress >= step ? "is-filled" : ""} key={step} />)}
                      </span>
                    </span>
                    <ArrowRight aria-hidden="true" className="vocab-library-arrow" size={16} />
                  </button>
                );
              })}
            </div>
            <nav aria-label="Vocabulary deck pages" className="vocab-library-pagination">
              <p aria-live="polite" role="status">
                Showing {deckStart + 1}–{Math.min(deckStart + DECK_PAGE_SIZE, filtered.length)} of {filtered.length} words
              </p>
              <div>
                <button
                  disabled={currentDeckPage === 0}
                  onClick={() => setDeckPage(currentDeckPage - 1)}
                  type="button"
                >
                  <ArrowLeft aria-hidden="true" size={15} /> Previous
                </button>
                <span>Page {currentDeckPage + 1} of {deckPageCount}</span>
                <button
                  disabled={currentDeckPage + 1 >= deckPageCount}
                  onClick={() => setDeckPage(currentDeckPage + 1)}
                  type="button"
                >
                  Next <ArrowRight aria-hidden="true" size={15} />
                </button>
              </div>
            </nav>
          </div>
        </div>
      ) : quizPrompt ? (
        <div
          className="vocab-deck-hero mx-auto max-w-2xl p-8 sm:p-10"
          onMouseLeave={handleTiltLeave}
          onMouseMove={(e) => handleTiltMove(e, false)}
          style={{ backgroundImage: quizTheme.bg }}
        >
          <span aria-hidden="true" className="vocab-deck-sheen" />

          <div className="vocab-deck-top">
            <span
              className="vocab-deck-meta-pill inline-flex items-center gap-1.5"
              style={{
                borderColor: `${quizTheme.accent}55`,
                color: quizTheme.accent,
              }}
            >
              <Sparkles size={13} /> HSK {quizPrompt.hskLevel} Quick Quiz
            </span>
            <span className="text-xs font-bold text-white/75">
              {quizSelection && !filtered.some(item => item.id === quizPrompt.id)
                ? "Reviewed"
                : `${activeQuizIndex + 1} / ${filtered.length}`}
            </span>
          </div>

          <div className="vocab-deck-main my-8 text-center">
            <p className="text-5xl font-black text-white">{quizPrompt.hanzi}</p>
            {showPinyin ? (
              <p className="mt-2 text-lg font-semibold" style={{ color: quizTheme.accent }}>
                {quizPrompt.pinyin}
              </p>
            ) : null}
          </div>

          {!quizState.canScore ? (
            <div className="vocab-deck-main rounded-2xl border border-amber-300/40 bg-amber-500/15 p-4 text-center text-sm font-semibold text-amber-100">
              At least 2 distinct vocabulary meanings are required to score Quick Quiz.
            </div>
          ) : (
            <div className="vocab-deck-main grid gap-3 sm:grid-cols-2">
              {quizState.options.map((option) => {
                const isChosen = selectedQuizAnswer === option;
                const isCorrect = option === quizPrompt.english;
                const showOutcome = selectedQuizAnswer !== null;

                return (
                  <button
                    className={`rounded-2xl border p-4 text-left text-sm font-bold transition ${
                      showOutcome && isCorrect
                        ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                        : showOutcome && isChosen && !isCorrect
                          ? "border-orange-400 bg-orange-500/20 text-orange-100"
                          : "border-white/15 bg-white/10 text-white hover:bg-white/20"
                    }`}
                    disabled={selectedQuizAnswer !== null || progressBlocked}
                    key={option}
                    onClick={() => {
                      if (recordProgress(quizPrompt.id, isCorrect)) setQuizSelection({ promptId: quizPrompt.id, option });
                    }}
                    type="button"
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          )}

          {selectedQuizAnswer !== null ? (
            <div className="vocab-deck-foot mt-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <LaoshiMascot
                  mood={selectedQuizAnswer === quizPrompt.english ? "clap" : "strict"}
                  size="xs"
                />
                <span
                  role="status"
                  className={`text-sm font-bold ${
                    selectedQuizAnswer === quizPrompt.english
                      ? "text-emerald-200"
                      : "text-orange-200"
                  }`}
                >
                  {selectedQuizAnswer === quizPrompt.english
                    ? "Spot on!"
                    : `Not quite. The correct answer is “${quizPrompt.english}”.`}
                </span>
              </div>
              <button
                className="rounded-full px-6 py-2.5 text-sm font-extrabold text-slate-900 transition hover:opacity-90"
                disabled={progressBlocked}
                onClick={() => {
                  if (pendingReview.current || progressBusy.current) return;
                  const remaining = filtered.findIndex(item => item.id === quizPrompt.id);
                  setQuizSelection(null);
                  setQuizIndex(remaining >= 0 ? (remaining + 1) % filtered.length : activeQuizIndex);
                  setQuizRound(round => round + 1);
                }}
                style={{ backgroundColor: quizTheme.accent }}
                type="button"
              >
                Next Word →
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
