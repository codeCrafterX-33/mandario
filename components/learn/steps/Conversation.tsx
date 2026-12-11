"use client";

import { useEffect, useState } from "react";
import { AudioPromptPlayer } from "@/components/exam/AudioPromptPlayer";
import { courseAudioPlaybackUrl } from "@/lib/course-audio-request";
import { ChineseLesson, LessonWord } from "@/lib/chinese-course";

import {
  RubySegment,
  SavedWordEntry,
  annotateChineseWithPinyin,
  segmentDialogueTokens,
} from "@/lib/chinese-tones";

import { Voice, TonePinyin, ToneLegend, RubyText, useShowPinyin } from "./shared";

function SpeakerAvatar({ isRight, speaker }: { isRight: boolean; speaker: string }) {
  const isGlasses = !isRight;
  return (
    <div className={`learn-chat-speaker ${isRight ? "learn-chat-speaker-right" : ""}`}>
      <div className="learn-chat-avatar" aria-hidden="true">
        {isGlasses ? (
          <svg viewBox="0 0 48 48" width="44" height="44" fill="none">
            <circle cx="24" cy="24" r="23" fill="#e6ecf5" stroke="#bcc8dc" strokeWidth="1.5" />
            <path d="M12 43c2-7 7-10 12-10s10 3 12 10" fill="#2f3645" />
            <path d="M14 21c0-7 4.5-11 10-11s10 4 10 11c0 6-4.5 10.5-10 10.5S14 27 14 21Z" fill="#f7d7be" />
            <path d="M13 20c.5-7 5-11.5 11-11.5S34.5 13 35 20c-2-3-5.5-4.5-11-4.5S15 17 13 20Z" fill="#2b2723" />
            <circle cx="19.5" cy="22" r="3.4" stroke="#2f3645" strokeWidth="1.4" fill="#ffffff" fillOpacity="0.45" />
            <circle cx="28.5" cy="22" r="3.4" stroke="#2f3645" strokeWidth="1.4" fill="#ffffff" fillOpacity="0.45" />
            <path d="M22.9 22h2.2" stroke="#2f3645" strokeWidth="1.4" />
            <circle cx="19.5" cy="22" r="1.1" fill="#2b2723" />
            <circle cx="28.5" cy="22" r="1.1" fill="#2b2723" />
            <path d="M21 27.2c1.8 1.4 4.2 1.4 6 0" stroke="#9e5a47" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 48 48" width="44" height="44" fill="none">
            <circle cx="24" cy="24" r="23" fill="#f9ead4" stroke="#e0c396" strokeWidth="1.5" />
            <path d="M12 43c2-7 7-10 12-10s10 3 12 10" fill="#c7523a" />
            <path d="M20 34l4 4 4-4" fill="#fbf7ec" />
            <path d="M14 21c0-7 4.5-11 10-11s10 4 10 11c0 6-4.5 10.5-10 10.5S14 27 14 21Z" fill="#f7d7be" />
            <path d="M13.5 20.5c.5-7 5-11.5 10.5-11.5s10 4.5 10.5 11.5c-2.5-2.5-6-4-10.5-4s-8 1.5-10.5 4Z" fill="#3a2921" />
            <circle cx="19.5" cy="22" r="1.2" fill="#2b2723" />
            <circle cx="28.5" cy="22" r="1.2" fill="#2b2723" />
            <circle cx="16.5" cy="24.8" r="1.7" fill="#e89a84" fillOpacity="0.55" />
            <circle cx="31.5" cy="24.8" r="1.7" fill="#e89a84" fillOpacity="0.55" />
            <path d="M20.8 26.8c2 1.6 4.4 1.6 6.4 0" stroke="#9e5a47" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        )}
      </div>
      <span className="learn-chat-name">{speaker}</span>
    </div>
  );
}

export function Conversation({ lesson, savedWords, onToggleSavedWord: handleToggleSave }: { lesson: ChineseLesson; savedWords: SavedWordEntry[]; onToggleSavedWord: (word: LessonWord) => void }) {
  const texts =
    lesson.texts && lesson.texts.length > 0
      ? lesson.texts
      : [{ title: "Dialogue", setting: "", lines: lesson.dialogue }];

  const globalShowPinyin = useShowPinyin();
  const [textIndex, setTextIndex] = useState(0);
  const [english, setEnglish] = useState(true);
  const [pinyin, setPinyin] = useState(globalShowPinyin);
  const [toneColors, setToneColors] = useState(true);
  const [rolePlay, setRolePlay] = useState(false);
  const [revealedTurns, setRevealedTurns] = useState<number[]>([]);
  const [line, setLine] = useState(0);
  const [inspectedWord, setInspectedWord] = useState<LessonWord | null>(null);

  useEffect(() => {
    setPinyin(globalShowPinyin);
  }, [globalShowPinyin]);


  const activeText = texts[textIndex] ?? texts[0];
  const selectedLine = activeText.lines[line] ?? activeText.lines[0];
  const isInspectedSaved =
    inspectedWord !== null &&
    savedWords.some((w) => w.hanzi === inspectedWord.hanzi);

  return (
    <>
      {texts.length > 1 && (
        <div className="learn-text-tabs" role="tablist" aria-label="Lesson dialogues and texts">
          {texts.map((text, idx) => (
            <button
              key={text.title}
              type="button"
              role="tab"
              aria-selected={idx === textIndex}
              className="learn-text-tab"
              onClick={() => {
                setTextIndex(idx);
                setLine(0);
                setRevealedTurns([]);
                setInspectedWord(null);
              }}
            >
              {text.title}
            </button>
          ))}
        </div>
      )}

      {activeText.setting && (
        <p className="learn-text-setting">{activeText.setting}</p>
      )}

      <div className="learn-controls">
        <label>
          <input
            type="checkbox"
            checked={pinyin}
            onChange={(e) => setPinyin(e.target.checked)}
          />
          Pinyin
        </label>
        <label>
          <input
            type="checkbox"
            checked={toneColors}
            onChange={(e) => setToneColors(e.target.checked)}
          />
          Tone colors
        </label>
        <label>
          <input
            type="checkbox"
            checked={english}
            onChange={(e) => setEnglish(e.target.checked)}
          />
          English hints
        </label>
        <label>
          <input
            type="checkbox"
            checked={rolePlay}
            onChange={(e) => {
              setRolePlay(e.target.checked);
              setRevealedTurns([]);
            }}
          />
          Role-play mode
        </label>
      </div>

      {toneColors && <ToneLegend />}

      <p className="learn-reader-hint">
        Tap any underlined word in the conversation to inspect its meaning, tone, and save it to your word bank.
      </p>

      <div className="learn-dialogue learn-dialogue-chat">
        {activeText.lines.map((item, idx) => {
          const masked =
            rolePlay && item.isLearnerTurn && !revealedTurns.includes(idx);
          const tokens = segmentDialogueTokens(item.chinese, lesson.words);
          const isRight = Boolean(item.isLearnerTurn) || idx % 2 === 1;
          const lineRuby: RubySegment[] | null = pinyin
            ? annotateChineseWithPinyin(item.chinese)
            : null;
          let charCursor = 0;

          const renderTokenContent = (text: string) => {
            const start = charCursor;
            charCursor += text.length;
            if (!lineRuby) return text;
            const slice = lineRuby.slice(start, charCursor);
            return slice.map((seg, sIdx) =>
              seg.pinyin ? (
                <ruby key={sIdx} className="learn-ruby">
                  {seg.char}
                  <rp>(</rp>
                  <rt
                    className={
                      toneColors && seg.tone ? `learn-tone-${seg.tone}` : undefined
                    }
                  >
                    {seg.pinyin}
                  </rt>
                  <rp>)</rp>
                </ruby>
              ) : (
                <span key={sIdx}>{seg.char}</span>
              ),
            );
          };

          return (
            <div
              key={`${textIndex}-${item.speaker}-${idx}`}
              className={`learn-chat-row ${isRight ? "learn-chat-row-right" : ""}`}
            >
              <SpeakerAvatar isRight={isRight} speaker={item.speaker} />
              <div className={`learn-chat-stack ${isRight ? "learn-chat-stack-right" : ""}`}>
                <div
                  className={`learn-dialogue-bubble ${isRight ? "learn-dialogue-even" : ""} ${
                    line === idx ? "learn-dialogue-active" : ""
                  }`}
                  onClick={() => {
                    setLine(idx);
                    if (masked) {
                      setRevealedTurns((prev) => [...prev, idx]);
                    }
                  }}
                >
                  {item.isLearnerTurn && (
                    <small className="learn-chat-turn-tag">Your turn</small>
                  )}
                  {masked ? (
                    <strong className="learn-masked-prompt">
                      Say this line aloud, then tap to peek ↗
                    </strong>
                  ) : (
                    <div className="learn-dialogue-zh" lang="zh-CN">
                      {tokens.map((tok, tIdx) => {
                        const content = renderTokenContent(tok.text);
                        return tok.word ? (
                          <button
                            key={tIdx}
                            type="button"
                            className={`learn-word-token ${
                              inspectedWord?.hanzi === tok.word.hanzi
                                ? "learn-word-token-active"
                                : ""
                            }`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setLine(idx);
                              setInspectedWord(tok.word ?? null);
                            }}
                          >
                            {content}
                          </button>
                        ) : (
                          <span key={tIdx} className="learn-dialogue-plain">
                            {content}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
                {english && (
                  <p className="learn-chat-english">
                    {masked ? `Hint: ${item.english}` : item.english}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {inspectedWord && (
        <aside className="learn-word-inspector" aria-live="polite">
          <div className="learn-inspector-head">
            <div>
              <strong lang="zh-CN">{inspectedWord.hanzi}</strong>
              <TonePinyin text={inspectedWord.pinyin} colored={toneColors} />
              {inspectedWord.pos && <em className="learn-pos">{inspectedWord.pos}</em>}
            </div>
            <button
              type="button"
              className="learn-secondary-btn learn-mini-btn"
              onClick={() => handleToggleSave(inspectedWord)}
            >
              {isInspectedSaved ? "★ Saved" : "☆ Save word"}
            </button>
          </div>
          <p>
            <b>{inspectedWord.meaning}</b> — <RubyText text={inspectedWord.hint} />
          </p>
          <AudioPromptPlayer
            preload="none"
            audioUrl={courseAudioPlaybackUrl(inspectedWord.hanzi, "female", lesson.trackId)}
            speechText={inspectedWord.hanzi}
            label={`Hear “${inspectedWord.hanzi}”`}
          />
        </aside>
      )}

      {selectedLine && (
        <Voice
          text={selectedLine.chinese}
          role={line % 2 === 1 ? "male" : "female"}
          label="Hear selected line"
        />
      )}
    </>
  );
}

