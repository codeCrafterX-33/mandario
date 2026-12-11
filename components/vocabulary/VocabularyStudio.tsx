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
} from "lucide-react";
import { filterVocabularyEntries } from "@/lib/course-vocabulary-filter";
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
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizRound, setQuizRound] = useState(0);
  const [quizSelection, setQuizSelection] = useState<QuizAnswerSelection | null>(null);

  const filtered = useMemo(
    () =>
      filterVocabularyEntries(items, {
        selectedLevel,
        selectedTrack,
        selectedLesson,
        query,
      }),
    [items, query, selectedLesson, selectedLevel, selectedTrack],
  );

  const activeTrackDecks =
    selectedTrack !== "all" && lessonDecks ? lessonDecks[selectedTrack] : [];
  const activeLessonMeta =
    selectedTrack !== "all" && selectedLesson !== "all"
      ? activeTrackDecks.find((d) => d.number === selectedLesson) ?? null
      : null;

  const deckPageCount = Math.ceil(filtered.length / DECK_PAGE_SIZE);
  const currentDeckPage = Math.min(deckPage, Math.max(0, deckPageCount - 1));
  const deckStart = currentDeckPage * DECK_PAGE_SIZE;

  useEffect(() => {
    setDeckPage(Math.floor(cardIndex / DECK_PAGE_SIZE));
  }, [cardIndex]);

  const currentCard = filtered[cardIndex] ?? filtered[0] ?? null;
  const [savedWords, setSavedWords] = useState(() => new Set(savedHanzi));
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
  const quizPrompt = filtered[quizIndex] ?? filtered[0] ?? null;
  const quizTheme = quizPrompt ? themeForLevel(quizPrompt.hskLevel) : themeForLevel(1);
  const selectedQuizAnswer = resolveSelectedQuizAnswer(quizSelection, quizPrompt?.id);

  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const playbackTokenRef = useRef(0);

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

  const quizState = useMemo(
    () => buildVocabularyQuizOptions(quizPrompt, filtered, items, quizRound),
    [filtered, items, quizPrompt, quizRound],
  );

  return (
    <section className="mt-10 space-y-8">
      {progressSaveState === 'saving' && <p role="status">Saving vocabulary progress…</p>}
      {progressSaveState === 'saved' && <p role="status">Vocabulary progress saved to your account.</p>}
      {progressSaveState === 'recovered' && <p role="status">Saved progress checked. The previous answer may not have been recorded. You can continue now.</p>}
      {progressSaveState === 'error' && <p role="alert">
        {pendingReview.current?.mayHaveReachedServer ? "We couldn’t confirm your last answer. Check saved progress before continuing." : "You’re offline. Reconnect to save your answer."}{" "}
        <button type="button" className="font-semibold underline" onClick={() => void recoverProgress()}>
          {pendingReview.current?.mayHaveReachedServer ? "Check saved progress" : "Retry saving answer"}
        </button>
      </p>}
      {(isSignedIn || savedHanzi) && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          {savedHanzi && (
            <Link href="/vocabulary/word-bank" prefetch={false} className="inline-flex items-center gap-2 font-bold text-ink underline underline-offset-4">
              <Bookmark size={16} aria-hidden="true" />
              My Word Bank ({savedWords.size} saved)
            </Link>
          )}
          {isSignedIn && (
            <Link href="/vocabulary/progress" prefetch={false} className="inline-flex min-h-11 items-center rounded-full border border-zinc-300 bg-white px-4 text-sm font-bold text-ink hover:border-zinc-500">
              Check progress
            </Link>
          )}
        </div>
      )}
      {/* Controls */}
      <div className="space-y-3 rounded-3xl border border-zinc-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 text-zinc-400" size={15} />
              <input
                aria-label="Search vocabulary"
                className="rounded-full border border-zinc-200 bg-paper py-1.5 pl-9 pr-4 text-sm text-ink focus:border-vermilion-400 focus:outline-none"
                onChange={(e) => {
                  setQuery(e.target.value);
                  setCardIndex(0);
                  setDeckPage(0);
                  setQuizIndex(0);
                  setQuizSelection(null);
                }}
                placeholder="Search hanzi, pinyin, english..."
                value={query}
              />
            </div>

            <button
              className="rounded-full border border-zinc-200 px-3.5 py-1.5 text-xs font-bold text-zinc-700"
              onClick={() => setShowPinyin((prev) => !prev)}
              type="button"
            >
              {showPinyin ? "Pinyin: On" : "Pinyin: Off"}
            </button>

            <div className="flex rounded-full bg-zinc-100 p-1">
              <button
                className={`rounded-full px-4 py-1 text-xs font-bold transition ${
                  mode === "flashcards" ? "bg-white text-ink shadow-sm" : "text-zinc-600"
                }`}
                onClick={() => setMode("flashcards")}
                type="button"
              >
                Flashcards
              </button>
              <button
                className={`rounded-full px-4 py-1 text-xs font-bold transition ${
                  mode === "quiz" ? "bg-white text-ink shadow-sm" : "text-zinc-600"
                }`}
                onClick={() => {
                  setMode("quiz");
                  setQuizSelection(null);
                }}
                type="button"
              >
                Quick Quiz
              </button>
            </div>
          </div>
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

      {filtered.length === 0 ? (
        <LaoshiMessage>
          <p>
            {query.trim()
              ? "I couldn’t find a match. Try a different search or choose another deck."
              : "There are no flashcards in this view. Try choosing another level or lesson."}
          </p>
        </LaoshiMessage>
      ) : mode === "flashcards" && currentCard ? (
        <div className="space-y-10">
          <div className="vocab-carousel-study space-y-5">
            <VocabularyFlashcardCarousel
              activeIndex={cardIndex}
              isFlipped={isFlipped}
              items={filtered}
              onFlip={() => setIsFlipped((prev) => !prev)}
              onSelect={(index) => {
                setCardIndex(index);
                setIsFlipped(false);
              }}
              showPinyin={showPinyin}
            />

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <button
                  aria-label="Previous flashcard"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-zinc-200 bg-white text-ink transition hover:bg-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermilion-500"
                  onClick={() => {
                    setIsFlipped(false);
                    setCardIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
                  }}
                  type="button"
                >
                  <ArrowLeft size={17} />
                </button>
                <span aria-live="polite" className="min-w-28 text-center text-xs font-bold text-zinc-600" role="status">
                  Card {cardIndex + 1} / {filtered.length}
                  {(mastery[currentCard.id] ?? 0) >= 5 ? " · Mastered" : ""}
                </span>
                <button
                  aria-label="Next flashcard"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-zinc-200 bg-white text-ink transition hover:bg-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermilion-500"
                  onClick={() => {
                    setIsFlipped(false);
                    setCardIndex((prev) => (prev + 1) % filtered.length);
                  }}
                  type="button"
                >
                  <ArrowRight size={17} />
                </button>
              </div>

              <div className="vocab-carousel-actions">
                <button
                  className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-4 py-2.5 text-sm font-bold text-ink transition hover:bg-zinc-100"
                  onClick={() => speakChinese(currentCard.hanzi, currentCard.audioUrl)}
                  type="button"
                >
                  <Volume2 size={15} />
                  Listen
                </button>
                <button
                  className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-4 py-2.5 text-sm font-bold text-ink transition hover:bg-zinc-100"
                  aria-label={isFlipped ? "Hide Meaning" : "Reveal Meaning"}
                  onClick={() => setIsFlipped((prev) => !prev)}
                  type="button"
                >
                  <RotateCw size={15} />
                  <span className="max-sm:hidden">{isFlipped ? "Hide Meaning" : "Reveal Meaning"}</span>
                  <span className="sm:hidden">{isFlipped ? "Hide" : "Reveal"}</span>
                </button>
                {savedHanzi && (
                  <button
                    type="button"
                    aria-label={`Save ${currentCard.hanzi} to My Word Bank`}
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

            {wordSaveError && <p role="alert" className="text-sm text-red-800">{wordSaveError}</p>}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4">
              <button
                className="rounded-full border border-zinc-200 bg-white px-4 py-2.5 text-sm font-bold text-zinc-700 transition hover:bg-zinc-100"
                disabled={progressBlocked}
                onClick={() => {
                  if (!recordProgress(currentCard.id, false)) return;
                  setIsFlipped(false);
                  setCardIndex((prev) => (prev + 1) % filtered.length);
                }}
                type="button"
              >
                Still Learning
              </button>
              <button
                className="inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-extrabold text-slate-900 transition hover:opacity-90"
                disabled={progressBlocked}
                onClick={() => {
                  if (!recordProgress(currentCard.id, true)) return;
                  setIsFlipped(false);
                  setCardIndex((prev) => (prev + 1) % filtered.length);
                }}
                style={{ backgroundColor: activeCardTheme.accent }}
                type="button"
              >
                <CheckCircle2 size={15} />
                I remembered this
              </button>
            </div>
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
                    <span aria-label={"Mastery " + progress + " of 5"} className="vocab-library-progress">
                      {[1, 2, 3, 4, 5].map((step) => <i className={progress >= step ? "is-filled" : ""} key={step} />)}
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
              {quizIndex + 1} / {filtered.length}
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
                  className={`text-sm font-bold ${
                    selectedQuizAnswer === quizPrompt.english
                      ? "text-emerald-200"
                      : "text-orange-200"
                  }`}
                >
                  {selectedQuizAnswer === quizPrompt.english
                    ? "Spot on!"
                    : "Not quite — check the answer above!"}
                </span>
              </div>
              <button
                className="rounded-full px-6 py-2.5 text-sm font-extrabold text-slate-900 transition hover:opacity-90"
                disabled={progressBlocked}
                onClick={() => {
                  if (pendingReview.current || progressBusy.current) return;
                  setQuizSelection(null);
                  setQuizIndex((prev) => (prev + 1) % filtered.length);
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
