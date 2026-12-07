"use client";

import { useState } from "react";
import { LaoshiMascot } from "@/components/mascot/LaoshiMascot";
import type { LessonExerciseItem } from "@/lib/chinese-course-types";
import { gradeExerciseAnswer } from "@/lib/chinese-course-exercises";
import { annotateChineseWithPinyin } from "@/lib/chinese-tones";
import { RubyText, Voice, useShowPinyin } from "./shared";

const LETTERS = ["A", "B", "C", "D"];

export function ExerciseWorkbook({ items }: { items: LessonExerciseItem[] }) {
  const globalShowPinyin = useShowPinyin();
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [peekPinyin, setPeekPinyin] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);
  const [finished, setFinished] = useState(false);

  const item = items[index] ?? items[0];
  if (!item) return null;

  if (finished) {
    return (
      <div className="learn-celebrate">
        <LaoshiMascot size="md" />
        <h3>Workbook complete!</h3>
        <p>
          You completed all {items.length} chapter exercises ({correctCount} first-try{" "}
          {correctCount === 1 ? "hit" : "hits"}).
        </p>
        <button
          type="button"
          className="learn-action"
          onClick={() => {
            setIndex(0);
            setPicked(null);
            setPeekPinyin(false);
            setCorrectCount(0);
            setSolvedIds([]);
            setFinished(false);
          }}
        >
          Redo exercises
        </button>
      </div>
    );
  }

  const isCorrect = picked !== null && gradeExerciseAnswer(item, picked);
  const selectedOption = picked !== null ? item.options[picked] : null;
  const completedBlankSentence =
    item.kind === "fill-blank"
      ? `${item.sentenceBefore ?? ""}${item.options[item.answer]?.text ?? ""}${item.sentenceAfter ?? ""}`
      : null;

  function handlePick(optionIdx: number) {
    if (isCorrect) return;
    const right = gradeExerciseAnswer(item, optionIdx);
    if (right && !solvedIds.includes(item.id)) {
      if (picked === null) {
        setCorrectCount((prev) => prev + 1);
      }
      setSolvedIds((prev) => [...prev, item.id]);
    }
    setPicked(optionIdx);
  }

  return (
    <div className="learn-exercise">
      <div className="learn-exercise-top">
        <span className="learn-focus-pill">{item.badge}</span>
        <small>
          Exercise {index + 1} / {items.length}
        </small>
      </div>

      <h3 className="learn-exercise-prompt">
        <RubyText text={item.prompt} />
      </h3>

      {item.kind === "fill-blank" && (
        <div className="learn-exercise-card">
          <p className="learn-exercise-sentence" lang="zh-CN">
            {item.sentenceBefore && <RubyText text={item.sentenceBefore} />}
            <span
              className={`learn-blank-slot ${
                isCorrect
                  ? "learn-blank-correct"
                  : picked !== null
                    ? "learn-blank-wrong"
                    : ""
              }`}
            >
              {selectedOption ? (
                <RubyText text={selectedOption.text} />
              ) : (
                "___"
              )}
            </span>
            {item.sentenceAfter && <RubyText text={item.sentenceAfter} />}
          </p>
          {item.englishHint && (
            <p className="learn-exercise-hint">{item.englishHint}</p>
          )}
        </div>
      )}

      {item.kind === "listening" && item.audioText && (
        <div className="learn-exercise-card">
          <Voice text={item.audioText} label="Play listening prompt" />
          {!isCorrect && globalShowPinyin && (
            <div className="learn-listening-hint-bar">
              <button
                type="button"
                className="learn-secondary-btn learn-mini-btn"
                aria-expanded={peekPinyin}
                onClick={() => setPeekPinyin((prev) => !prev)}
              >
                {peekPinyin ? "Hide Pinyin hint" : "Peek Pinyin hint"}
              </button>
              {peekPinyin && (
                <p className="learn-listening-pinyin" aria-live="polite">
                  {annotateChineseWithPinyin(item.audioText).map((seg, sIdx) =>
                    seg.pinyin ? (
                      <span
                        key={sIdx}
                        className={
                          seg.tone ? `learn-tone-${seg.tone} learn-py-syllable` : "learn-py-syllable"
                        }
                      >
                        {seg.pinyin}
                      </span>
                    ) : (
                      <span key={sIdx}>{seg.char}</span>
                    ),
                  )}
                </p>
              )}
            </div>
          )}
          {isCorrect && (
            <p className="learn-exercise-transcript" lang="zh-CN">
              <strong>Transcript:</strong> <RubyText text={item.audioText} />
              {item.englishHint ? ` — ${item.englishHint}` : ""}
            </p>
          )}
        </div>
      )}

      {item.kind === "dialogue-reply" && item.speakerLine && (
        <div className="learn-exercise-card">
          <div className="learn-exercise-speaker-bubble">
            <small>SPEAKER A</small>
            <p className="learn-exercise-sentence" lang="zh-CN">
              <RubyText text={item.speakerLine} />
            </p>
            {item.englishHint && (
              <span className="learn-exercise-hint">{item.englishHint}</span>
            )}
          </div>
          <Voice text={item.speakerLine} label="Hear Speaker A" />
        </div>
      )}

      <div className="learn-answers">
        {item.options.map((option, optionIdx) => (
          <button
            key={option.text}
            type="button"
            disabled={isCorrect}
            aria-pressed={picked === optionIdx}
            onClick={() => handlePick(optionIdx)}
          >
            <span>{LETTERS[optionIdx]}</span>
            <span className="learn-option-text">
              <RubyText text={option.text} />
            </span>
          </button>
        ))}
      </div>

      {selectedOption && (
        <div className="learn-note" role="status">
          <p>
            {isCorrect ? "✦ " : "Try again: "}
            <RubyText text={selectedOption.explanation} />
          </p>
          {isCorrect && completedBlankSentence && (
            <Voice text={completedBlankSentence} label="Hear complete sentence" />
          )}
        </div>
      )}

      {isCorrect && (
        <button
          type="button"
          className="learn-action"
          onClick={() => {
            if (index + 1 >= items.length) {
              setFinished(true);
            } else {
              setIndex((prev) => prev + 1);
              setPicked(null);
              setPeekPinyin(false);
            }
          }}
        >
          {index + 1 >= items.length ? "Finish exercises →" : "Next exercise →"}
        </button>
      )}
    </div>
  );
}
