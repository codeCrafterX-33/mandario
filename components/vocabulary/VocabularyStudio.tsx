"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Volume2, RotateCw, CheckCircle2, Sparkles, Search, BookOpen } from "lucide-react";
import {
  buildVocabularyQuizOptions,
  resolveSelectedQuizAnswer,
  type QuizAnswerSelection,
} from "@/lib/vocabulary-quiz";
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
};

type VocabularyStudioProps = {
  fixedLevel?: number;
  items: VocabEntry[];
  initialMastery: Record<string, number>;
  isSignedIn: boolean;
};

type LevelTheme = {
  bg: string;
  accent: string;
};

function themeForLevel(hskLevel: number): LevelTheme {
  if (hskLevel === 1) {
    return {
      bg: "radial-gradient(circle at 86% 16%, rgba(52, 211, 153, 0.34), transparent 54%), linear-gradient(135deg, #0d3a2f 0%, #0f1822 100%)",
      accent: "#34d399",
    };
  }
  if (hskLevel === 2) {
    return {
      bg: "radial-gradient(circle at 86% 16%, rgba(251, 191, 36, 0.36), transparent 54%), linear-gradient(135deg, #3f290b 0%, #1a1714 100%)",
      accent: "#fbbf24",
    };
  }
  if (hskLevel === 3) {
    return {
      bg: "radial-gradient(circle at 86% 16%, rgba(96, 165, 250, 0.36), transparent 54%), linear-gradient(135deg, #132c52 0%, #0f172a 100%)",
      accent: "#60a5fa",
    };
  }
  if (hskLevel === 4) {
    return {
      bg: "radial-gradient(circle at 86% 16%, rgba(244, 114, 182, 0.34), transparent 54%), linear-gradient(135deg, #321847 0%, #151828 100%)",
      accent: "#f472b6",
    };
  }
  return {
    bg: "radial-gradient(circle at 86% 16%, rgba(94, 234, 212, 0.3), transparent 54%), linear-gradient(135deg, #134e4a 0%, #162235 100%)",
    accent: "#5eead4",
  };
}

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
  initialMastery,
  isSignedIn,
  items,
}: VocabularyStudioProps) {
  const [selectedLevel, setSelectedLevel] = useState<number | "all">(fixedLevel ?? "all");
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"flashcards" | "quiz">("flashcards");
  const [showPinyin, setShowPinyin] = useState(true);
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [mastery, setMastery] = useState<Record<string, number>>(initialMastery);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizSelection, setQuizSelection] = useState<QuizAnswerSelection | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedLevel !== "all" && item.hskLevel !== selectedLevel) {
        return false;
      }
      if (!q) return true;
      return (
        item.hanzi.toLowerCase().includes(q) ||
        item.pinyin.toLowerCase().includes(q) ||
        item.english.toLowerCase().includes(q)
      );
    });
  }, [items, query, selectedLevel]);

  const currentCard = filtered[cardIndex] ?? filtered[0] ?? null;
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

  const recordProgress = async (vocabularyId: string, correct: boolean) => {
    setMastery((prev) => ({
      ...prev,
      [vocabularyId]: correct ? Math.min((prev[vocabularyId] ?? 0) + 1, 5) : 0,
    }));

    if (!isSignedIn) return;
    try {
      await fetch("/api/vocabulary/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vocabularyId, correct }),
      });
    } catch {
      // Ignore network errors for optimistic UI
    }
  };

  const quizState = useMemo(
    () => buildVocabularyQuizOptions(quizPrompt, filtered, items),
    [filtered, items, quizPrompt],
  );

  return (
    <section className="mt-10 space-y-8">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-zinc-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          {(fixedLevel ? [fixedLevel] : ["all", 1, 2, 3, 4, 5, 6] as const).map((lvl) => (
            <button
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                selectedLevel === lvl
                  ? "bg-ink text-white"
                  : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
              }`}
              key={lvl}
              onClick={() => {
                setSelectedLevel(lvl);
                setCardIndex(0);
                setQuizIndex(0);
                setIsFlipped(false);
                setQuizSelection(null);
              }}
              type="button"
            >
              {lvl === "all" ? "All Levels" : `HSK ${lvl}`}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 text-zinc-400" size={15} />
            <input
              className="rounded-full border border-zinc-200 bg-paper py-1.5 pl-9 pr-4 text-sm text-ink focus:border-vermilion-400 focus:outline-none"
              onChange={(e) => {
                setQuery(e.target.value);
                setCardIndex(0);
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

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-zinc-300 bg-white p-12 text-center text-zinc-600">
          No vocabulary items match your filter.
        </div>
      ) : mode === "flashcards" && currentCard ? (
        <div className="space-y-10">
          {/* Active Flashcard Hero */}
          <div
            className="vocab-deck-hero mx-auto max-w-2xl p-8 sm:p-12"
            onMouseLeave={handleTiltLeave}
            onMouseMove={(e) => handleTiltMove(e, false)}
            style={{ backgroundImage: activeCardTheme.bg }}
          >
            <span aria-hidden="true" className="vocab-deck-sheen" />

            <div className="vocab-deck-top">
              <span
                className="vocab-deck-meta-pill"
                style={{
                  borderColor: `${activeCardTheme.accent}55`,
                  color: activeCardTheme.accent,
                }}
              >
                HSK {currentCard.hskLevel}
                {currentCard.partOfSpeech ? ` · ${currentCard.partOfSpeech}` : ""}
              </span>
              <span className="text-xs font-bold text-white/75">
                Card {cardIndex + 1} / {filtered.length}
                {(mastery[currentCard.id] ?? 0) > 0 ? " · Mastered" : ""}
              </span>
            </div>

            <div className="vocab-deck-main my-10 text-center">
              <p className="text-6xl font-black tracking-tight text-white sm:text-7xl">
                {currentCard.hanzi}
              </p>
              {showPinyin ? (
                <p
                  className="mt-3 text-xl font-semibold"
                  style={{ color: activeCardTheme.accent }}
                >
                  {currentCard.pinyin}
                </p>
              ) : null}

              <button
                className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/20"
                onClick={() => speakChinese(currentCard.hanzi, currentCard.audioUrl)}
                type="button"
              >
                <Volume2 size={15} />
                Listen
              </button>
            </div>

            {isFlipped ? (
              <div className="vocab-deck-main rounded-2xl border border-white/15 bg-black/30 p-5 text-center">
                <p className="text-xl font-bold text-white">{currentCard.english}</p>
                {currentCard.exampleHanzi ? (
                  <div className="mt-4 border-t border-white/15 pt-4 text-sm">
                    <p className="font-bold text-white">{currentCard.exampleHanzi}</p>
                    {currentCard.examplePinyin ? (
                      <p className="mt-0.5" style={{ color: activeCardTheme.accent }}>
                        {currentCard.examplePinyin}
                      </p>
                    ) : null}
                    {currentCard.exampleEnglish ? (
                      <p className="mt-1 text-white/75">{currentCard.exampleEnglish}</p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="vocab-deck-foot mt-8 flex-wrap gap-3">
              <button
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-white/20"
                onClick={() => setIsFlipped((prev) => !prev)}
                type="button"
              >
                <RotateCw size={15} />
                {isFlipped ? "Hide Meaning" : "Reveal Meaning"}
              </button>

              <div className="flex gap-2">
                <button
                  className="rounded-full border border-white/15 bg-black/30 px-4 py-2.5 text-sm font-bold text-white/85 transition hover:bg-black/45"
                  onClick={() => {
                    void recordProgress(currentCard.id, false);
                    setIsFlipped(false);
                    setCardIndex((prev) => (prev + 1) % filtered.length);
                  }}
                  type="button"
                >
                  Still Learning
                </button>
                <button
                  className="inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-extrabold text-slate-900 transition hover:opacity-90"
                  onClick={() => {
                    void recordProgress(currentCard.id, true);
                    setIsFlipped(false);
                    setCardIndex((prev) => (prev + 1) % filtered.length);
                  }}
                  style={{ backgroundColor: activeCardTheme.accent }}
                  type="button"
                >
                  <CheckCircle2 size={15} />
                  Mastered
                </button>
              </div>
            </div>
          </div>

          {/* Interactive Word Deck Grid */}
          <div>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-black tracking-tight text-ink">
                Vocabulary Deck ({filtered.length})
              </h2>
              <span className="text-xs font-semibold text-zinc-500">
                Click any card to practice above
              </span>
            </div>

            <div className="vocab-deck-grid">
              {filtered.map((item, idx) => {
                const theme = themeForLevel(item.hskLevel);
                const isSelected = item.id === currentCard.id;
                const isMastered = (mastery[item.id] ?? 0) > 0;

                return (
                  <button
                    className="vocab-deck-card"
                    key={item.id}
                    onClick={() => {
                      setCardIndex(idx);
                      setIsFlipped(false);
                    }}
                    onMouseLeave={handleTiltLeave}
                    onMouseMove={(e) => handleTiltMove(e, true)}
                    style={{
                      backgroundImage: theme.bg,
                      borderColor: isSelected ? theme.accent : "rgba(255, 255, 255, 0.14)",
                      boxShadow: isSelected
                        ? `0 12px 26px rgba(15, 23, 42, 0.22), 0 0 0 2px ${theme.accent}`
                        : undefined,
                    }}
                    type="button"
                  >
                    <span aria-hidden="true" className="vocab-deck-sheen" />

                    <div className="vocab-deck-top">
                      <span
                        className="vocab-deck-meta-pill"
                        style={{
                          borderColor: `${theme.accent}55`,
                          color: theme.accent,
                        }}
                      >
                        HSK {item.hskLevel}
                        {item.partOfSpeech ? ` · ${item.partOfSpeech}` : ""}
                      </span>

                      {isSelected ? (
                        <span
                          className="vocab-deck-status-pill"
                          style={{ backgroundColor: theme.accent }}
                        >
                          <CheckCircle2 size={12} />
                          Active
                        </span>
                      ) : isMastered ? (
                        <span
                          className="vocab-deck-status-pill"
                          style={{ backgroundColor: theme.accent }}
                        >
                          <CheckCircle2 size={12} />
                          Mastered
                        </span>
                      ) : (
                        <span aria-hidden="true" className="vocab-deck-icon-dot">
                          <BookOpen size={14} />
                        </span>
                      )}
                    </div>

                    <div className="vocab-deck-main">
                      <div className="vocab-deck-hanzi">{item.hanzi}</div>
                      {showPinyin ? (
                        <div className="vocab-deck-pinyin" style={{ color: theme.accent }}>
                          {item.pinyin}
                        </div>
                      ) : null}
                      <div className="vocab-deck-english">{item.english}</div>
                    </div>

                    <div className="vocab-deck-foot">
                      <span className="vocab-deck-formula">
                        HSK {item.hskLevel} · CARD {idx + 1}
                      </span>
                      <span className="vocab-deck-cue">Practice →</span>
                    </div>
                  </button>
                );
              })}
            </div>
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
                    disabled={selectedQuizAnswer !== null}
                    key={option}
                    onClick={() => {
                      setQuizSelection({ promptId: quizPrompt.id, option });
                      void recordProgress(quizPrompt.id, isCorrect);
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
            <div className="vocab-deck-foot mt-6 justify-end">
              <button
                className="rounded-full px-6 py-2.5 text-sm font-extrabold text-slate-900 transition hover:opacity-90"
                onClick={() => {
                  setQuizSelection(null);
                  setQuizIndex((prev) => (prev + 1) % filtered.length);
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
