"use client";

import { useEffect, useMemo, useState } from "react";

import { LaoshiMascot } from "@/components/mascot/LaoshiMascot";
import type { LessonBuilderItem } from "@/lib/chinese-course-types";
import { gradeSentenceBuilder } from "@/lib/chinese-course-exercises";

import { Voice, TonePinyin, RubyText, useShowPinyin } from "./shared";

function deterministicTileOrder(item: LessonBuilderItem): number[] {
  const indices = item.tokens.map((_, idx) => idx);
  if (indices.length <= 1) return indices;
  const seed = item.id
    .split("")
    .reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 997, 7);
  const shifted = indices.map(
    (_, idx) => indices[(idx + 1 + (seed % (indices.length - 1))) % indices.length],
  );
  const isSameAsAnswer = shifted.every((val, idx) => val === item.answerOrder[idx]);
  return isSameAsAnswer ? [...shifted].reverse() : shifted;
}

export function SentenceBuilder({ items }: { items: LessonBuilderItem[] }) {
  const globalShowPinyin = useShowPinyin();
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<number[]>([]);
  const [checked, setChecked] = useState<boolean | null>(null);
  const [showPinyin, setShowPinyin] = useState(globalShowPinyin);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    setShowPinyin(globalShowPinyin);
  }, [globalShowPinyin]);

  const item = items[index] ?? items[0];
  const bankOrder = useMemo(() => (item ? deterministicTileOrder(item) : []), [item]);

  if (!item) return null;

  if (finished) {
    return (
      <div className="learn-celebrate">
        <LaoshiMascot size="md" />
        <h3>Sentences assembled!</h3>
        <p>You put every phrase together in natural Mandarin word order.</p>
        <button
          type="button"
          className="learn-action"
          onClick={() => {
            setIndex(0);
            setChosen([]);
            setChecked(null);
            setFinished(false);
          }}
        >
          Practice again
        </button>
      </div>
    );
  }

  const builtChinese = chosen.map((idx) => item.tokens[idx]?.zh ?? "").join("");

  return (
    <div className="learn-builder">
      <div className="learn-builder-top">
        <small>
          Sentence {index + 1} / {items.length}
        </small>
        <label>
          <input
            type="checkbox"
            checked={showPinyin}
            onChange={(e) => setShowPinyin(e.target.checked)}
          />
          Pinyin hints
        </label>
      </div>

      <h3>
        <RubyText text={item.prompt} />
      </h3>
      <p className="learn-builder-english">Target: “{item.english}”</p>

      <div className="learn-builder-tray" aria-label="Your sentence">
        {chosen.length === 0 ? (
          <span className="learn-tray-placeholder">
            Tap tiles below to build the Chinese sentence…
          </span>
        ) : (
          chosen.map((tokenIdx, pos) => {
            const token = item.tokens[tokenIdx];
            if (!token) return null;
            return (
              <button
                key={`chosen-${pos}-${tokenIdx}`}
                type="button"
                className="learn-tile learn-tile-selected"
                disabled={checked === true}
                onClick={() => {
                  setChecked(null);
                  setChosen((prev) => prev.filter((_, i) => i !== pos));
                }}
              >
                <strong lang="zh-CN">{token.zh}</strong>
                {showPinyin && token.pinyin && (
                  <small>
                    <TonePinyin text={token.pinyin} forceShow />
                  </small>
                )}
              </button>
            );
          })
        )}
      </div>

      <div className="learn-builder-bank" aria-label="Available word tiles">
        {bankOrder.map((tokenIdx) => {
          const token = item.tokens[tokenIdx];
          const used = chosen.includes(tokenIdx);
          if (!token) return null;
          return (
            <button
              key={`bank-${tokenIdx}`}
              type="button"
              className="learn-tile"
              disabled={used || checked === true}
              onClick={() => {
                setChecked(null);
                setChosen((prev) => [...prev, tokenIdx]);
              }}
            >
              <strong lang="zh-CN">{token.zh}</strong>
              {showPinyin && token.pinyin && (
                <small>
                  <TonePinyin text={token.pinyin} />
                </small>
              )}
            </button>
          );
        })}
      </div>

      <div className="learn-char-actions">
        <button
          type="button"
          className="learn-action"
          disabled={chosen.length === 0 || checked === true}
          onClick={() => setChecked(gradeSentenceBuilder(item, chosen))}
        >
          Check sentence
        </button>
        {chosen.length > 0 && checked !== true && (
          <button
            type="button"
            className="learn-secondary-btn"
            onClick={() => {
              setChosen([]);
              setChecked(null);
            }}
          >
            Reset tiles
          </button>
        )}
      </div>

      <div aria-live="polite">
        {checked !== null && (
          <p className="learn-note">
            {checked ? "✦ Nice! " : "Not quite — "}
            <RubyText text={item.explanation} />
          </p>
        )}
      </div>

      {checked && (
        <>
          <Voice text={builtChinese} label="Hear your sentence" />
          <button
            type="button"
            className="learn-action"
            onClick={() => {
              if (index === items.length - 1) {
                setFinished(true);
              } else {
                setIndex((prev) => prev + 1);
                setChosen([]);
                setChecked(null);
              }
            }}
          >
            {index === items.length - 1 ? "Finish sentence drill" : "Next sentence →"}
          </button>
        </>
      )}
    </div>
  );
}

