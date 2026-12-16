"use client";

import { useState } from "react";
import Image from "next/image";

import { LaoshiMascot } from "@/components/mascot/LaoshiMascot";
import { ChineseLesson, LessonWord } from "@/lib/chinese-course";

import {
  SavedWordEntry,
  checkPinyinTyping,
} from "@/lib/chinese-tones";

import { Voice, TonePinyin, ToneLegend, RubyText } from "./shared";
import { CharacterDrillLink } from "../CharacterDrillLink";
import type { LessonCharacterDrills } from "@/lib/character-drill";

export function WordPocket({ lesson, savedWords, characterDrills, initialWord, onToggleSavedWord: handleToggleSave }: {
  lesson: ChineseLesson; savedWords: SavedWordEntry[]; onToggleSavedWord: (word: LessonWord) => void;
  characterDrills?: LessonCharacterDrills; initialWord?: string;
}) {
  const [tab, setTab] = useState<"explore" | "type">("explore");
  const [open, setOpen] = useState<string[]>([]);
  const [selected, setSelected] = useState(initialWord ?? lesson.words[0]?.hanzi ?? "");
  const allOpen = open.length === lesson.words.length;


  // Active Pinyin typing recall state
  const [typeIdx, setTypeIdx] = useState(0);
  const [typed, setTyped] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; exactTones: boolean } | null>(null);
  const [typeDone, setTypeDone] = useState(false);

  const activeWord = lesson.words[typeIdx] ?? lesson.words[0];

  const handleCheckTyping = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWord) return;
    setFeedback(
      checkPinyinTyping(typed, activeWord.pinyin, activeWord.acceptedPinyin),
    );
  };

  return (
    <>
      <div className="learn-controls">
        <div className="learn-mode-tabs" role="tablist" aria-label="Vocabulary study mode">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "explore"}
            onClick={() => setTab("explore")}
          >
            Explore cards ({lesson.words.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "type"}
            onClick={() => setTab("type")}
          >
            Type Pinyin drill
          </button>
        </div>

        {tab === "explore" && (
          <button
            type="button"
            className="learn-secondary-btn learn-mini-btn"
            onClick={() =>
              setOpen(allOpen ? [] : lesson.words.map((word) => word.hanzi))
            }
          >
            {allOpen ? "Hide all meanings" : "Reveal all meanings"}
          </button>
        )}
      </div>

      {tab === "explore" ? (
        <>
          <ToneLegend />
          <div className="learn-words">
            {lesson.words.map((word) => {
              const isOpen = open.includes(word.hanzi);
              const isSaved = savedWords.some((w) => w.hanzi === word.hanzi);
              return (
                <div key={word.hanzi} id={"word-" + word.hanzi} className="learn-word-slot">
                  <button
                    type="button"
                    className={`learn-word-card ${isOpen ? "learn-word-card-flipped" : ""}`}
                    aria-pressed={isOpen}
                    onClick={() => {
                      setSelected(word.hanzi);
                      setOpen((prev) =>
                        prev.includes(word.hanzi)
                          ? prev.filter((item) => item !== word.hanzi)
                          : [...prev, word.hanzi],
                      );
                    }}
                  >
                    <span className="learn-word-card-inner">
                      <span className="learn-word-face learn-word-face-front" aria-hidden={isOpen}>
                        {word.pos && <em className="learn-pos">{word.pos}</em>}
                        <span lang="zh-CN" className="learn-hanzi">
                          {word.hanzi}
                        </span>
                        <TonePinyin text={word.pinyin} />
                        <small className="learn-flip-cue">Tap to turn ↻</small>
                      </span>

                      <span className="learn-word-face learn-word-face-back" aria-hidden={!isOpen}>
                        {lesson.trackId !== "hsk-3" && lesson.trackId !== "hsk-4" && word.image && (
                          <span className="learn-word-illustration">
                            {isOpen && (
                              <Image
                                src={word.image.src}
                                alt={word.image.alt}
                                width={640}
                                height={640}
                                loading="lazy"
                                unoptimized
                              />
                            )}
                          </span>
                        )}
                        {word.pos && <em className="learn-pos">{word.pos}</em>}
                        <span lang="zh-CN" className="learn-hanzi">
                          {word.hanzi}
                        </span>
                        <TonePinyin text={word.pinyin} />
                        <strong>{word.meaning}</strong>
                        <small>
                          <RubyText text={word.hint} />
                        </small>
                        {word.example && (
                          <span className="learn-word-example">
                            <b lang="zh-CN">
                              <RubyText text={word.example.zh} pinyin={word.example.pinyin} />
                            </b>{" "}
                            · {word.example.en}
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`learn-word-save-btn ${isSaved ? "learn-word-save-btn-saved" : ""}`}
                    aria-pressed={isSaved}
                    aria-label={
                      isSaved
                        ? `Remove ${word.hanzi} from My Word Bank`
                        : `Save ${word.hanzi} to My Word Bank`
                    }
                    title={isSaved ? "Saved in My Word Bank" : "Save to My Word Bank"}
                    onClick={() => handleToggleSave(word)}
                  >
                    <span aria-hidden="true">{isSaved ? "★" : "☆"}</span>
                    <span>{isSaved ? "Saved" : "Save"}</span>
                  </button>
                  <CharacterDrillLink slug={lesson.slug} drills={characterDrills} word={word.hanzi} />
                </div>
              );
            })}
          </div>
          {selected && <Voice text={selected} />}
        </>
      ) : typeDone ? (
        <div className="learn-celebrate">
          <LaoshiMascot size="md" />
          <h3>Pinyin recall mastered!</h3>
          <p>You actively typed every word in this chapter from memory.</p>
          <button
            type="button"
            className="learn-action"
            onClick={() => {
              setTypeIdx(0);
              setTyped("");
              setFeedback(null);
              setTypeDone(false);
            }}
          >
            Practice typing again
          </button>
        </div>
      ) : activeWord ? (
        <div className="learn-typing-drill">
          <div className="learn-builder-top">
            <small>
              Word {typeIdx + 1} / {lesson.words.length}
            </small>
            <small>Tip: type tone numbers (e.g. ni3 hao3) or plain pinyin</small>
          </div>

          <div className="learn-typing-prompt">
            <strong lang="zh-CN">{activeWord.hanzi}</strong>
            <span>{activeWord.meaning}</span>
            {activeWord.pos && <em className="learn-pos">{activeWord.pos}</em>}
          </div>

          <Voice text={activeWord.hanzi} label="Hear pronunciation" />

          <form className="learn-typing-form" onSubmit={handleCheckTyping}>
            <label htmlFor="learn-pinyin-input" className="learn-sr-only">
              Type the pinyin for {activeWord.hanzi}
            </label>
            <input
              id="learn-pinyin-input"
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
                      : "Right syllables! (Add tone numbers next time to lock in tones.) "}
                    Target: <TonePinyin text={activeWord.pinyin} forceShow /> —{" "}
                    <RubyText text={activeWord.hint} />
                  </>
                ) : (
                  <>
                    Not quite — listen again or check the tone marks. Answer:{" "}
                    <TonePinyin text={activeWord.pinyin} forceShow />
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
                if (typeIdx === lesson.words.length - 1) {
                  setTypeDone(true);
                } else {
                  setTypeIdx((i) => i + 1);
                  setTyped("");
                  setFeedback(null);
                }
              }}
            >
              {typeIdx === lesson.words.length - 1 ? "Finish typing drill" : "Next word →"}
            </button>
          )}
        </div>
      ) : null}
    </>
  );
}

