"use client";

import { useMemo, useState } from "react";
import { AudioPromptPlayer } from "@/components/exam/AudioPromptPlayer";
import { LaoshiMascot } from "@/components/mascot/LaoshiMascot";
import { courseAudioPlaybackUrl } from "@/lib/course-audio-request";
import { LessonPhonetics } from "@/lib/chinese-course";

import { Voice, TonePinyin, RubyText, useCourseTrackId } from "./shared";

export function PhoneticsLab({ phonetics }: { phonetics: LessonPhonetics }) {
  const trackId = useCourseTrackId();
  const [tab, setTab] = useState<"explore" | "ear">("explore");
  const [selected, setSelected] = useState(0);

  // Deterministic ear-training order
  const earOrder = useMemo(() => {
    const indices = phonetics.items.map((_, i) => i);
    return indices.length > 1 ? [...indices.slice(1), indices[0]] : indices;
  }, [phonetics.items]);

  const [earStep, setEarStep] = useState(0);
  const [earGuess, setEarGuess] = useState<number | null>(null);
  const [earScore, setEarScore] = useState(0);
  const [earDone, setEarDone] = useState(false);

  const item = phonetics.items[selected] ?? phonetics.items[0];
  if (!item) return null;

  const targetIdx = earOrder[earStep] ?? 0;
  const targetItem = phonetics.items[targetIdx] ?? phonetics.items[0];
  const earCorrect = earGuess !== null && earGuess === targetIdx;

  return (
    <>
      <div className="learn-mode-tabs learn-section-tabs" role="tablist" aria-label="Sound practice mode">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "explore"}
          onClick={() => setTab("explore")}
        >
          Explore sounds
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "ear"}
          onClick={() => setTab("ear")}
        >
          Blind ear test
        </button>
      </div>

      {tab === "explore" ? (
        <>
          <div className="learn-tones">
            {phonetics.items.map((entry, idx) => (
              <button
                key={entry.id}
                type="button"
                aria-pressed={idx === selected}
                onClick={() => setSelected(idx)}
              >
                {entry.contourPath ? (
                  <svg viewBox="0 0 200 120" aria-hidden="true">
                    <path
                      d={entry.contourPath}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="9"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : (
                  <span className="learn-phonetic-badge">{entry.badge}</span>
                )}
                <strong lang="zh-CN">{entry.contourPath ? entry.label : entry.chinese}</strong>
                <span>
                  {entry.contourPath ? (
                    `${entry.badge} · ${entry.meaning}`
                  ) : (
                    <>
                      <TonePinyin text={entry.pinyin} forceShow /> · {entry.meaning}
                    </>
                  )}
                </span>
              </button>
            ))}
          </div>

          <div className="learn-note">
            <strong>
              {item.chinese} (<TonePinyin text={item.pinyin} forceShow />) — {item.meaning}
            </strong>
            <p>
              <RubyText text={item.hint} />
            </p>
          </div>

          <Voice key={item.id} text={item.chinese} />

          <div className="learn-note">
            <strong>
              <RubyText text={phonetics.tipTitle} />
            </strong>
            <p>
              <RubyText text={phonetics.tipBody} />
            </p>
            {phonetics.tipExamples?.length ? (
              <div className="learn-inline-voice">
                {phonetics.tipExamples.map((example) => (
                  <div key={example.zh} className="learn-tip-example">
                    <p className="learn-tip-example-zh" lang="zh-Hans">
                      <RubyText text={example.zh} pinyin={example.pinyin} />
                    </p>
                    <p className="learn-tip-example-en">{example.en}</p>
                    <div className="mt-2">
                      <AudioPromptPlayer
                        preload="none"
                        audioUrl={courseAudioPlaybackUrl(example.zh, "female", trackId)}
                        speechText={example.zh}
                        label="Hear example"
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : phonetics.tipAudioText && (
              <div className="learn-inline-voice">
                <div className="learn-tip-example">
                  <p className="learn-tip-example-zh" lang="zh-Hans">
                    <RubyText text={phonetics.tipAudioText} pinyin={phonetics.tipAudioPinyin} />
                  </p>
                  {phonetics.tipAudioEnglish && (
                    <p className="learn-tip-example-en">{phonetics.tipAudioEnglish}</p>
                  )}
                </div>
                <AudioPromptPlayer
                  preload="none"
                  audioUrl={courseAudioPlaybackUrl(phonetics.tipAudioText, "female", trackId)}
                  speechText={phonetics.tipAudioText}
                  label="Hear example"
                />
              </div>
            )}
          </div>
        </>
      ) : earDone ? (
        <div className="learn-celebrate">
          <LaoshiMascot size="md" />
          <h3>Ear training complete!</h3>
          <p>
            You identified <strong>{earScore}</strong> of{" "}
            <strong>{earOrder.length}</strong> sounds by ear on your first try.
          </p>
          <button
            type="button"
            className="learn-action"
            onClick={() => {
              setEarStep(0);
              setEarGuess(null);
              setEarScore(0);
              setEarDone(false);
            }}
          >
            Run blind ear test again
          </button>
        </div>
      ) : (
        <div className="learn-ear-box">
          <div className="learn-builder-top">
            <small>
              Listening check {earStep + 1} / {earOrder.length}
            </small>
            <small>Score: {earScore}</small>
          </div>
          <h3>Listen without reading — which sound did you hear?</h3>
          <Voice key={targetItem.id} text={targetItem.chinese} label="Play mystery sound" />
          <div className="learn-answers">
            {phonetics.items.map((choice, idx) => (
              <button
                key={choice.id}
                type="button"
                aria-pressed={earGuess === idx}
                disabled={earCorrect}
                onClick={() => {
                  if (earGuess === null && idx === targetIdx) {
                    setEarScore((s) => s + 1);
                  }
                  setEarGuess(idx);
                }}
              >
                <span>{idx + 1}</span>
                <strong lang="zh-CN">{choice.chinese}</strong>
                <TonePinyin text={choice.pinyin} forceShow />
                <small>({choice.badge})</small>
              </button>
            ))}
          </div>
          <div aria-live="polite">
            {earGuess !== null && (
              <p className="learn-note">
                {earCorrect
                  ? `✦ Spot on! That was ${targetItem.chinese} (${targetItem.pinyin}) — ${targetItem.meaning}.`
                  : `Not quite — listen again and notice the pitch shape. Hint: ${targetItem.hint}`}
              </p>
            )}
          </div>
          {earCorrect && (
            <button
              type="button"
              className="learn-action"
              onClick={() => {
                if (earStep === earOrder.length - 1) {
                  setEarDone(true);
                } else {
                  setEarStep((s) => s + 1);
                  setEarGuess(null);
                }
              }}
            >
              {earStep === earOrder.length - 1 ? "Finish ear test" : "Next sound →"}
            </button>
          )}
        </div>
      )}
    </>
  );
}

