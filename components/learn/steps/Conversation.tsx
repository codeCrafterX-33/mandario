"use client";

import { useEffect, useState } from "react";
import { AudioPromptPlayer } from "@/components/exam/AudioPromptPlayer";
import { resolveCourseAudioUrl } from "@/lib/course-audio";
import { ChineseLesson, LessonWord } from "@/lib/chinese-course";

import {
  RubySegment,
  SAVED_WORDS_KEY,
  SavedWordEntry,
  annotateChineseWithPinyin,
  readSavedWords,
  segmentDialogueTokens,
  toggleSavedWord,
} from "@/lib/chinese-tones";

import { Voice, TonePinyin, ToneLegend, RubyText, useShowPinyin } from "./shared";

export function Conversation({ lesson }: { lesson: ChineseLesson }) {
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
  const [savedWords, setSavedWords] = useState<SavedWordEntry[]>([]);

  useEffect(() => {
    setPinyin(globalShowPinyin);
  }, [globalShowPinyin]);

  useEffect(() => {
    let cancelled = false;
    let local: SavedWordEntry[] = [];
    try {
      local = readSavedWords(localStorage.getItem(SAVED_WORDS_KEY));
      setSavedWords(local);
    } catch {
      setSavedWords([]);
    }

    void fetch("/api/learn/progress")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { authenticated?: boolean; savedWords?: SavedWordEntry[] } | null) => {
        if (cancelled || !data?.authenticated || !Array.isArray(data.savedWords)) return;
        const byHanzi = new Map<string, SavedWordEntry>();
        for (const w of data.savedWords) byHanzi.set(w.hanzi, w);
        for (const w of local) if (!byHanzi.has(w.hanzi)) byHanzi.set(w.hanzi, w);
        const merged = Array.from(byHanzi.values());
        setSavedWords(merged);
        try {
          localStorage.setItem(SAVED_WORDS_KEY, JSON.stringify(merged));
        } catch {
          // Ignore storage error
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const handleToggleSave = (word: LessonWord) => {
    const alreadySaved = savedWords.some((item) => item.hanzi === word.hanzi);
    const entry = {
      hanzi: word.hanzi,
      pinyin: word.pinyin,
      meaning: word.meaning,
    };
    const next = toggleSavedWord(savedWords, entry);
    setSavedWords(next);
    try {
      localStorage.setItem(SAVED_WORDS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
    void fetch("/api/learn/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "word",
        action: alreadySaved ? "remove" : "save",
        word: entry,
      }),
    }).catch(() => {});
  };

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

      <div className="learn-dialogue">
        {activeText.lines.map((item, idx) => {
          const masked =
            rolePlay && item.isLearnerTurn && !revealedTurns.includes(idx);
          const tokens = segmentDialogueTokens(item.chinese, lesson.words);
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
              className={`learn-dialogue-bubble ${idx % 2 === 1 ? "learn-dialogue-even" : ""} ${
                line === idx ? "learn-dialogue-active" : ""
              }`}
              onClick={() => {
                setLine(idx);
                if (masked) {
                  setRevealedTurns((prev) => [...prev, idx]);
                }
              }}
            >
              <small>
                {item.speaker}
                {item.isLearnerTurn ? " · Your turn" : ""}
              </small>
              {masked ? (
                <>
                  <strong className="learn-masked-prompt">
                    Say this line aloud, then tap to peek ↗
                  </strong>
                  {english && <span>Hint: {item.english}</span>}
                </>
              ) : (
                <>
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
                  {english && <span>{item.english}</span>}
                </>
              )}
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
            audioUrl={resolveCourseAudioUrl(inspectedWord.hanzi, "female", lesson.trackId)}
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

