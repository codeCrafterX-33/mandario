import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import esmock from 'esmock';

Object.assign(globalThis, { React });

test('mobile audio collapse hides controls from interaction while retaining the audio player', async () => {
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { body: {} } });
  try {
    for (const minimized of [false, true]) {
      let stateIndex = 0;
      const { Voice } = await esmock.strict(path.resolve('components/learn/steps/shared.tsx'), {
        react: { ...React, useState: () => [stateIndex++ === 0 ? true : minimized, () => {}] },
        'react-dom': { createPortal: (children: React.ReactNode) => children },
        [path.resolve('lib/course-audio.ts')]: { resolveCourseAudioUrl: () => 'https://example.com/chinese.mp3' },
        [path.resolve('components/exam/AudioPromptPlayer.tsx')]: {
          AudioPromptPlayer: () => React.createElement('audio', { src: 'https://example.com/chinese.mp3' }),
        },
      });
      const html = renderToStaticMarkup(React.createElement(Voice, { text: '你好' }));
      // Both states retain the player rather than conditionally unmounting it.
      assert.equal((html.match(/<audio/g) ?? []).length, 1);
      assert.match(html, /aria-label="Minimize audio player"/);
      assert.match(html, /aria-label="Open audio player"/);
      assert.equal(html.includes('is-minimized'), minimized);
      assert.equal(html.includes('inert=""'), minimized);
      assert.equal(html.includes('tabindex="0"'), minimized);
    }
  } finally {
    if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument);
    else Reflect.deleteProperty(globalThis, 'document');
  }
});
