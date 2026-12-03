"use client";

import { useState } from "react";

import { LessonDailyPhrase } from "@/lib/chinese-course";

import { Voice, TonePinyin, RubyText } from "./shared";

export function DailyPhrases({ phrases }: { phrases: LessonDailyPhrase[] }) {
  const [selected, setSelected] = useState(0);
  const current = phrases[selected] ?? phrases[0];
  if (!current) return null;

  return (
    <>
      <div className="learn-phrases-grid">
        {phrases.map((phrase, idx) => (
          <button
            key={phrase.chinese}
            type="button"
            aria-pressed={idx === selected}
            className="learn-phrase-card"
            onClick={() => setSelected(idx)}
          >
            <span className="learn-focus-pill">{phrase.context}</span>
            <strong lang="zh-CN">
              <RubyText text={phrase.chinese} />
            </strong>
            <TonePinyin text={phrase.pinyin} />
            <p>{phrase.english}</p>
          </button>
        ))}
      </div>
      <Voice text={current.chinese} label={`Hear “${current.chinese}”`} />
    </>
  );
}

