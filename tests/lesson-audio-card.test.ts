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
        [path.resolve('lib/course-audio-request.ts')]: { courseAudioPlaybackUrl: () => '/api/learn/audio?text=example' },
        [path.resolve('components/exam/AudioPromptPlayer.tsx')]: {
          AudioPromptPlayer: ({ audioUrl, preload }: { audioUrl: string; preload: 'none' }) =>
            React.createElement('audio', { src: audioUrl, preload }),
        },
      });
      const html = renderToStaticMarkup(React.createElement(Voice, { text: '你好' }));
      // Both states retain the player rather than conditionally unmounting it.
      assert.equal((html.match(/<audio/g) ?? []).length, 1);
      assert.match(html, /src="\/api\/learn\/audio\?text=example"/);
      assert.match(html, /preload="none"/);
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

test('a failed recording load still plays the device Mandarin voice', async () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const previousUtterance = Object.getOwnPropertyDescriptor(globalThis, 'SpeechSynthesisUtterance');
  const spoken: Array<{ text: string; lang: string; rate: number }> = [];
  const fakeAudio = {
    currentTime: 0,
    playbackRate: 1,
    pause: () => {},
    play: () => Promise.reject(new Error('Recording not found')),
  };
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {
    speechSynthesis: { getVoices: () => [], cancel: () => {}, speak: (value: typeof spoken[number]) => spoken.push(value) },
  } });
  Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', { configurable: true, value: class {
    constructor(public text: string) {}
  } });

  try {
    let refs = 0;
    let states = 0;
    const { AudioPromptPlayer } = await esmock.strict(path.resolve('components/exam/AudioPromptPlayer.tsx'), {
      react: { ...React,
        useRef: (initial: unknown) => ({ current: refs++ === 0 ? fakeAudio : initial }),
        useCallback: (fn: unknown) => fn,
        useEffect: () => {},
        useState: (initial: unknown) => [states++ === 3 ? true : initial, () => {}],
      },
    });

    function findPlayAction(node: React.ReactNode): (() => void) | undefined {
      if (Array.isArray(node)) {
        for (const child of node) {
          const action = findPlayAction(child);
          if (action) return action;
        }
      }
      if (React.isValidElement<{ className?: string; onClick?: () => void; children?: React.ReactNode }>(node)) {
        return node.props.className?.includes('audio-prompt-play')
          ? node.props.onClick
          : findPlayAction(node.props.children);
      }
    }

    const play = findPlayAction(AudioPromptPlayer({
      audioUrl: '/api/learn/audio?text=missing', speechText: '你好', preload: 'none',
    }));
    assert.ok(play);
    play();
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(spoken.map(({ text, lang, rate }) => ({ text, lang, rate })), [
      { text: '你好', lang: 'zh-CN', rate: 1 },
    ]);
  } finally {
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
    if (previousUtterance) Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', previousUtterance);
    else Reflect.deleteProperty(globalThis, 'SpeechSynthesisUtterance');
  }
});
