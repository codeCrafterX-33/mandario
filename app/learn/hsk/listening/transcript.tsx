'use client';
import { useState } from 'react';
import { annotateChineseWithPinyin, segmentDialogueTokens } from '@/lib/chinese-tones';
import type { LessonWord } from '@/lib/chinese-course';
import { RubyText } from '@/components/learn/steps/shared';
import { showLaoshiToast } from '@/components/mascot/laoshi-toast-bus';

export function TranscriptLine({ zh, pinyin, english, layer, toneColors, words, onInspect }: {
  zh: string; pinyin: string; english: string; layer: number; toneColors: boolean;
  words: LessonWord[]; onInspect: (word: LessonWord) => void;
}) {
  if (layer === 0) return null;
  const ruby = annotateChineseWithPinyin(zh, pinyin);
  let cursor = 0;
  return <div className="listening-transcript">
    <p lang="zh-Hans">{segmentDialogueTokens(zh, words).map((token, i) => {
      const segments = ruby.slice(cursor, cursor + token.text.length); cursor += token.text.length;
      const content = layer >= 2 ? segments.map((s, j) => s.pinyin
        ? <ruby key={j}>{s.char}<rp>(</rp><rt className={toneColors ? `learn-tone-${s.tone}` : undefined}>{s.pinyin}</rt><rp>)</rp></ruby>
        : <span key={j}>{s.char}</span>) : token.text;
      return token.word ? <button className="listening-word" key={i} onClick={() => onInspect(token.word!)}>{content}</button> : <span key={i}>{content}</span>;
    })}</p>
    {layer >= 3 && <p>{english}</p>}
  </div>;
}
export function WordInspector({ word, canSave }: { word: LessonWord; canSave: boolean }) {
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  async function save() {
    if (!canSave) return;
    setState('saving');
    try {
      const response = await fetch('/api/learn/progress', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'word', action: 'save', word: { hanzi: word.hanzi, pinyin: word.pinyin, meaning: word.meaning } }) });
      if (!response.ok) throw new Error();
      setState('saved');
      showLaoshiToast({
        mood: 'clap',
        title: 'Saved to word bank',
        message: `${word.hanzi} (${word.pinyin}) — ${word.meaning}`,
        dedupeKey: `word:${word.hanzi}`,
      });
    } catch {
      setState('error');
      showLaoshiToast({
        mood: 'strict',
        title: 'Could not save word',
        message: 'Please retry saving this word.',
        dedupeKey: `word-err:${word.hanzi}`,
      });
    }
  }
  return <aside className="listening-word-inspector" aria-label="Selected word">
    <strong><RubyText text={word.hanzi} pinyin={word.pinyin} showPinyin /></strong><p>{word.meaning}</p>
    <button onClick={() => void save()} disabled={!canSave || state === 'saving' || state === 'saved'}>{state === 'saved' ? 'Saved to your word bank' : state === 'saving' ? 'Saving…' : state === 'error' ? 'Retry saving word' : 'Save word'}</button>
    {!canSave && <p>Word saving is unavailable for this session.</p>}
    {state === 'error' && <p role="alert">The word could not be saved. Please retry.</p>}
  </aside>;
}
