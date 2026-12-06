import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import esmock from 'esmock';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { listeningEpisodes } from '../lib/listening-curriculum';
import { emptyAssistance, emptyListening, emptySpeaking } from '../lib/listening-measurement';
import { listeningContentVersion } from '../lib/listening-progress';
import { LAOSHI_TOAST_EVENT, showLaoshiToast } from '../components/mascot/laoshi-toast-bus';

// tsx's test transform uses the classic JSX runtime for the Next.js preserve setting.
Object.assign(globalThis, { React });

const root = process.cwd();
const episode = listeningEpisodes[0];
const baseProps = {
  audioUrl: 'https://example.com/full.mp3',
  lineAudioUrls: episode.lineAudioKeys.map((_, index) => `https://example.com/line-${index + 1}.mp3`),
  episode,
  canSave: true,
  contentVersion: listeningContentVersion(episode),
  words: [],
  previouslyPractised: false,
};

async function loadListeningPractice() {
  const mod = await esmock.strict(path.join(root, 'app/learn/hsk/listening/practice.tsx'), {
    [path.join(root, 'components/ui/SelectField.tsx')]: {
      SelectField: ({ label, value }: { label: string; value: string }) =>
        React.createElement('div', { 'data-select': label, 'data-value': value }),
    },
    [path.join(root, 'components/mascot/LaoshiMessage.tsx')]: {
      LaoshiMessage: ({ children }: { children: React.ReactNode }) =>
        React.createElement('div', { className: 'laoshi-stub' }, children),
    },
    [path.join(root, 'app/learn/hsk/listening/speaking-studio.tsx')]: {
      SpeakingStudio: () => React.createElement('div', { className: 'speaking-stub' }),
    },
  });
  return mod.ListeningPractice;
}

test('Guided Review renders all questions including choices for first-try correct answers', async () => {
  const ListeningPractice = await loadListeningPractice();
  const html = renderToStaticMarkup(
    React.createElement(ListeningPractice, {
      ...baseProps,
      initialAttempt: {
        id: '11111111-1111-4111-8111-111111111111',
        firstAnswers: [1, 2],
        nextQuestion: episode.questions.length,
        measurementVersion: 1,
        independentScore: null,
        listeningMeta: { ...emptyListening(), checkStarted: true, playedRatio: 1, normalRatio: 1 },
        assistanceMeta: emptyAssistance(),
        speakingMeta: emptySpeaking(),
      },
    }),
  );

  assert.ok(html.includes('Question 1 of 2'));
  assert.ok(html.includes('Question 2 of 2'));
  assert.ok(html.includes('Your first answer:'));
  assert.ok(html.includes('Coffee'));
  assert.ok(html.includes('Correct on your first answer:'));
  assert.ok(html.includes('Twelve yuan'));
  assert.ok(html.includes('Two yuan'));
  assert.ok(html.includes('Twenty yuan'));
  assert.ok(html.includes('Your answer'));
  assert.ok(!html.includes('Tone colors'));
});

test('fresh Listening Check starts with one Laoshi prompt and hidden line player', async () => {
  const ListeningPractice = await loadListeningPractice();
  const html = renderToStaticMarkup(
    React.createElement(ListeningPractice, {
      ...baseProps,
      initialAttempt: null,
    }),
  );

  assert.ok(html.includes('Listen to the conversation, then answer 2 questions about what you hear.'));
  assert.ok(html.includes('class="listening-line-bar" hidden=""'));
});

test('EpisodeNav renders Completed stickers and completion count for finished episodes', async () => {
  const mod = await esmock.strict(path.join(root, 'app/learn/hsk/listening/episode-nav.tsx'), {
    'next/link': {
      default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) =>
        React.createElement('a', { href, ...rest }, children),
    },
  });
  const html = renderToStaticMarkup(
    React.createElement(mod.EpisodeNav, {
      items: [
        { id: 'hsk1-cafe', audioKey: 'a', href: '/learn/hsk/listening?episode=1', metaLabel: 'Episode 1 · Lesson 3', title: 'At the café', isCurrent: true },
        { id: 'hsk1-cafe-order', audioKey: 'b', href: '/learn/hsk/listening?episode=2', metaLabel: 'Episode 2 · Lesson 3', title: 'One more drink', isCurrent: false },
      ],
      initialCompletedIds: ['hsk1-cafe'],
    }),
  );

  assert.ok(html.includes('1/2 done'));
  assert.ok(html.includes('listening-completed-sticker'));
  assert.equal(html.split('Completed').length - 1, 1);
});

test('showLaoshiToast dispatches custom toast events when window is present and is safe in SSR', () => {
  assert.doesNotThrow(() => showLaoshiToast({ mood: 'clap', message: 'Saved' }));
  const events: unknown[] = [];
  const originalWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    dispatchEvent(event: Event) {
      events.push(event);
      return true;
    },
  };
  try {
    showLaoshiToast({ mood: 'clap', title: 'Word saved', message: '茶 saved' });
    assert.equal(events.length, 1);
    const custom = events[0] as CustomEvent<{ mood: string; title: string; message: string }>;
    assert.equal(custom.type, LAOSHI_TOAST_EVENT);
    assert.equal(custom.detail.mood, 'clap');
    assert.equal(custom.detail.title, 'Word saved');
  } finally {
    if (originalWindow === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = originalWindow;
  }
});
