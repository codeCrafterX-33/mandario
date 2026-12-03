"use client";

import { useState } from "react";

import { LessonGrammarPoint } from "@/lib/chinese-course";

import { Voice, TonePinyin, RubyText } from "./shared";

export function GrammarNotes({ points }: { points: LessonGrammarPoint[] }) {
  const [selectedAudio, setSelectedAudio] = useState(
    points[0]?.examples[0]?.zh ?? "",
  );

  return (
    <div className="learn-grammar-list">
      {points.map((point, idx) => (
        <article key={point.id} className="learn-grammar-card">
          <div className="learn-grammar-head">
            <span className="learn-focus-pill">Point {idx + 1}</span>
            <h3>
              <RubyText text={point.title} />
            </h3>
          </div>
          {point.formula && (
            <p className="learn-grammar-formula">
              <strong>Formula:</strong> <RubyText text={point.formula} />
            </p>
          )}
          <p className="learn-grammar-summary">
            <RubyText text={point.summary} />
          </p>
          <div className="learn-grammar-examples">
            {point.examples.map((ex, exIdx) => (
              <button
                key={`${point.id}-${exIdx}`}
                type="button"
                aria-pressed={selectedAudio === ex.zh}
                className="learn-example-btn"
                onClick={() => setSelectedAudio(ex.zh)}
              >
                <strong lang="zh-CN">{ex.zh}</strong>
                <TonePinyin text={ex.pinyin} />
                <small>{ex.en}</small>
              </button>
            ))}
          </div>
          {point.watchOut && (
            <p className="learn-grammar-watchout">
              <b>Watch out:</b> <RubyText text={point.watchOut} />
            </p>
          )}
        </article>
      ))}
      {selectedAudio && (
        <Voice text={selectedAudio} label={`Hear “${selectedAudio}”`} />
      )}
    </div>
  );
}

