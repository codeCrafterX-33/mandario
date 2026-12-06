"use client";

import { useState } from "react";
import { AudioPromptPlayer } from "@/components/exam/AudioPromptPlayer";
import type { CourseTrackId } from "@/lib/chinese-course";
import {
  SavedWordEntry,
  checkPinyinTyping,
  splitPinyinTokens,
} from "@/lib/chinese-tones";
import { resolveCourseAudioUrl } from "@/lib/course-audio";

function ColoredPinyin({ text }: { text: string }) {
  const tokens = splitPinyinTokens(text);
  return (
    <span>
      {tokens.map((tok, i) =>
        tok.tone ? (
          <span key={i} className={`learn-tone-${tok.tone}`}>
            {tok.text}
          </span>
        ) : (
          <span key={i}>{tok.text}</span>
        ),
      )}
    </span>
  );
}

const WORDS_PER_PAGE = 10;

export function SavedWordsDeck({
  words,
  trackId,
  onRemove,
}: {
  words: SavedWordEntry[];
  trackId: CourseTrackId;
  onRemove: (word: SavedWordEntry) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const [mode, setMode] = useState<"cards" | "drill">("cards");
  const [flipped, setFlipped] = useState<string[]>([]);
  const [showFrontPinyin, setShowFrontPinyin] = useState(false);
  const [selectedAudio, setSelectedAudio] = useState<string>(words[0]?.hanzi ?? "");
  const [page, setPage] = useState(1);

  // Active Pinyin typing drill state
  const [drillIdx, setDrillIdx] = useState(0);
  const [typed, setTyped] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; exactTones: boolean } | null>(null);
  const [drillDone, setDrillDone] = useState(false);

  if (words.length === 0) {
    return (
      <section className="learn-wordbank learn-wordbank-empty" aria-label="My Word Bank">
        <div className="learn-wordbank-head">
          <div>
            <p className="learn-eyebrow">PERSONAL REVIEW DECK</p>
            <h3>★ My Word Bank · 0 saved words</h3>
          </div>
        </div>
        <p className="learn-wordbank-empty-copy">
          Tap <strong>☆</strong> on any Word Pocket flashcard or tap any underlined word inside a
          lesson dialogue to save words into your personal review deck here.
        </p>
      </section>
    );
  }

  const safeIdx = Math.min(drillIdx, Math.max(0, words.length - 1));
  const activeWord = words[safeIdx] ?? words[0];
  const activeAudioHanzi =
    words.some((w) => w.hanzi === selectedAudio) ? selectedAudio : words[0]?.hanzi ?? "";
  const allFlipped = words.length > 0 && words.every((w) => flipped.includes(w.hanzi));

  const handleCheckDrill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWord) return;
    setFeedback(checkPinyinTyping(typed, activeWord.pinyin));
  };

  const resetDrill = () => {
    setDrillIdx(0);
    setTyped("");
    setFeedback(null);
    setDrillDone(false);
  };

  return (
    <section className="learn-wordbank" aria-label="My Word Bank">
      <div className="learn-wordbank-head">
        <div>
          <p className="learn-eyebrow">PERSONAL REVIEW DECK · SYNCED</p>
          <h3>
            ★ My Word Bank · {words.length} saved {words.length === 1 ? "word" : "words"}
          </h3>
        </div>
        <div className="learn-wordbank-head-actions">
          <button
            type="button"
            className="learn-secondary-btn learn-mini-btn"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
          >
            {expanded ? "Hide deck" : "Open deck"}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="learn-wordbank-body">
          <div className="learn-controls">
            <div className="learn-mode-tabs learn-section-tabs" role="tablist" aria-label="Word bank study mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "cards"}
                aria-pressed={mode === "cards"}
                onClick={() => setMode("cards")}
              >
                Flip cards ({words.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "drill"}
                aria-pressed={mode === "drill"}
                onClick={() => {
                  setMode("drill");
                  resetDrill();
                }}
              >
                Type Pinyin drill
              </button>
            </div>

            {mode === "cards" && (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={showFrontPinyin}
                    onChange={(e) => setShowFrontPinyin(e.target.checked)}
                  />
                  Pinyin on front
                </label>
                <button
                  type="button"
                  className="learn-secondary-btn learn-mini-btn"
                  onClick={() =>
                    setFlipped(allFlipped ? [] : words.map((w) => w.hanzi))
                  }
                >
                  {allFlipped ? "Turn all back" : "Reveal all"}
                </button>
              </>
            )}
          </div>

          {mode === "cards" ? (
            (() => {
              const totalPages = Math.max(1, Math.ceil(words.length / WORDS_PER_PAGE));
              const safePage = Math.min(page, totalPages);
              const startIdx = (safePage - 1) * WORDS_PER_PAGE;
              const pageWords = words.slice(startIdx, startIdx + WORDS_PER_PAGE);

              return (
                <>
                  <div className="learn-words learn-wordbank-grid">
                    {pageWords.map((word) => {
                  const isFlipped = flipped.includes(word.hanzi);
                  return (
                    <div key={word.hanzi} className="learn-wordbank-slot">
                      <button
                        type="button"
                        className={`learn-word-card ${isFlipped ? "learn-word-card-flipped" : ""}`}
                        aria-pressed={isFlipped}
                        onClick={() => {
                          setSelectedAudio(word.hanzi);
                          setFlipped((prev) =>
                            prev.includes(word.hanzi)
                              ? prev.filter((item) => item !== word.hanzi)
                              : [...prev, word.hanzi],
                          );
                        }}
                      >
                        <span className="learn-word-card-inner">
                          <span
                            className="learn-word-face learn-word-face-front"
                            aria-hidden={isFlipped}
                          >
                            <span lang="zh-CN" className="learn-hanzi">
                              {word.hanzi}
                            </span>
                            {showFrontPinyin && <ColoredPinyin text={word.pinyin} />}
                            <small className="learn-flip-cue">Tap to turn ↻</small>
                          </span>

                          <span
                            className="learn-word-face learn-word-face-back"
                            aria-hidden={!isFlipped}
                          >
                            <span lang="zh-CN" className="learn-hanzi">
                              {word.hanzi}
                            </span>
                            <ColoredPinyin text={word.pinyin} />
                            <strong>{word.meaning}</strong>
                          </span>
                        </span>
                      </button>

                      <button
                        type="button"
                        className="learn-wordbank-remove"
                        aria-label={`Remove ${word.hanzi} from word bank`}
                        title="Remove from word bank"
                        onClick={() => onRemove(word)}
                      >
                        ×
                      </button>
                    </div>
                  );
                })}
                  </div>

                  {totalPages > 1 && (
                    <nav className="learn-wordbank-pagination" aria-label="Word bank pages">
                      <button
                        type="button"
                        className="learn-secondary-btn learn-mini-btn"
                        disabled={safePage <= 1}
                        onClick={() => setPage(safePage - 1)}
                      >
                        ← Prev
                      </button>
                      <span className="learn-wordbank-page-info">
                        Page {safePage} of {totalPages}
                      </span>
                      <button
                        type="button"
                        className="learn-secondary-btn learn-mini-btn"
                        disabled={safePage >= totalPages}
                        onClick={() => setPage(safePage + 1)}
                      >
                        Next →
                      </button>
                    </nav>
                  )}
                  {activeAudioHanzi && (
                    <div className="learn-wordbank-audio">
                      <AudioPromptPlayer
                        audioUrl={resolveCourseAudioUrl(activeAudioHanzi, "female", trackId)}
                        speechText={activeAudioHanzi}
                        label={`Hear “${activeAudioHanzi}”`}
                      />
                    </div>
                  )}
                </>
              );
            })()
          ) : drillDone ? (
            <div className="learn-celebrate">
              <span aria-hidden="true">✦</span>
              <h3>Word bank drill complete!</h3>
              <p>You actively recalled all {words.length} saved words from memory.</p>
              <button type="button" className="learn-action" onClick={resetDrill}>
                Drill saved words again
              </button>
            </div>
          ) : activeWord ? (
            <div className="learn-typing-drill">
              <div className="learn-builder-top">
                <small>
                  Saved word {safeIdx + 1} / {words.length}
                </small>
                <small>Type tone numbers (e.g. ni3 hao3) or plain pinyin</small>
              </div>

              <div className="learn-typing-prompt">
                <strong lang="zh-CN">{activeWord.hanzi}</strong>
                <span>{activeWord.meaning}</span>
              </div>

              <div className="learn-wordbank-audio">
                <AudioPromptPlayer
                  audioUrl={resolveCourseAudioUrl(activeWord.hanzi, "female", trackId)}
                  speechText={activeWord.hanzi}
                  label="Hear pronunciation"
                />
              </div>

              <form className="learn-typing-form" onSubmit={handleCheckDrill}>
                <label htmlFor="learn-wordbank-input" className="learn-sr-only">
                  Type the pinyin for {activeWord.hanzi}
                </label>
                <input
                  id="learn-wordbank-input"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Type pinyin (e.g. ni3 hao3)…"
                  value={typed}
                  onChange={(e) => {
                    setTyped(e.target.value);
                    if (feedback) setFeedback(null);
                  }}
                />
                <button type="submit" className="learn-action" disabled={!typed.trim()}>
                  Check
                </button>
              </form>

              <div aria-live="polite">
                {feedback && (
                  <p className="learn-note">
                    {feedback.ok ? (
                      <>
                        ✦{" "}
                        {feedback.exactTones
                          ? "Exact tones! "
                          : "Right syllables! (Try adding tone numbers next time.) "}
                        Target: <ColoredPinyin text={activeWord.pinyin} />
                      </>
                    ) : (
                      <>
                        Not quite — listen again or check the tone marks. Answer:{" "}
                        <ColoredPinyin text={activeWord.pinyin} />
                      </>
                    )}
                  </p>
                )}
              </div>

              {feedback?.ok && (
                <button
                  type="button"
                  className="learn-action"
                  onClick={() => {
                    if (safeIdx >= words.length - 1) {
                      setDrillDone(true);
                    } else {
                      setDrillIdx((i) => i + 1);
                      setTyped("");
                      setFeedback(null);
                    }
                  }}
                >
                  {safeIdx >= words.length - 1 ? "Finish drill →" : "Next saved word →"}
                </button>
              )}
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
