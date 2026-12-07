import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import esmock from 'esmock';
import path from 'node:path';
import { hsk3Lessons } from '../lib/chinese-course';
Object.assign(globalThis, { React });

test('HSK 3 word cards omit illustration slots while preserving vocabulary and other tracks', async () => {
  const { WordPocket } = await esmock.strict(path.join(process.cwd(), 'components/learn/steps/WordPocket.tsx'), {
    [path.join(process.cwd(), 'components/mascot/LaoshiMascot.tsx')]: { LaoshiMascot: () => null },
  });
  const lesson = hsk3Lessons[0];
  const render = (trackId: 'hsk-3' | 'hsk-2') => renderToStaticMarkup(React.createElement(WordPocket, {
    lesson: {...lesson, trackId}, savedWords: [], onToggleSavedWord() {},
  }));
  const html = render('hsk-3');
  assert.ok(!html.includes('learn-word-illustration'));
  assert.ok(html.includes(lesson.words[0].hanzi));
  assert.ok(html.includes('Type Pinyin drill'));
  assert.ok(render('hsk-2').includes('learn-word-illustration'));
});
