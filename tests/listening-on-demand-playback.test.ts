import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { build } from 'esbuild';
import esmock from 'esmock';
import postcss from 'postcss';
import React from 'react';
import { listeningEpisodes } from '../lib/listening-curriculum';

const practice = 'app/learn/hsk/listening/practice.tsx';
Object.assign(globalThis, { React });

test('the initial listening check excludes review, recording and pinyin code', async () => {
  const { metafile } = await build({
    entryPoints: [practice], bundle: true, splitting: true, format: 'esm',
    write: false, outdir: 'memory-only', metafile: true, jsx: 'automatic',
    external: ['react', 'react-dom', 'next', 'lucide-react', '*.css'],
  });
  const outputs = metafile.outputs;
  const initial = new Set<string>();
  function walk(file: string) {
    if (initial.has(file)) return;
    initial.add(file);
    for (const edge of outputs[file].imports) {
      if (!edge.external && edge.kind !== 'dynamic-import') walk(edge.path);
    }
  }
  walk(Object.keys(outputs).find(file => outputs[file].entryPoint === practice)!);
  const eager = [...initial].flatMap(file => Object.keys(outputs[file].inputs));
  for (const name of ['transcript.tsx', 'speaking-studio.tsx', 'local-recorder.tsx', 'pinyin-pro/']) {
    assert.ok(Object.keys(metafile.inputs).some(file => file.includes(name)), name + ' must still be reachable');
    assert.ok(!eager.some(file => file.includes(name)), name + ' loaded before its tab opened');
  }
});

test('the decorative poster is desktop-only but mobile retains the paper gradients', () => {
  const sheet = postcss.parse(readFileSync('app/learn/hsk/listening/listening.css', 'utf8'));
  const mobile: string[] = [], desktop: string[] = [];
  sheet.walkRules('.listening-lab', rule => {
    const media = rule.parent;
    const min = media?.type === 'atrule' && media.params.match(/min-width:\s*(\d+)px/);
    const desktopOnly = min && Number(min[1]) > 680;
    rule.walkDecls(decl => {
      desktop.push(decl.value);
      if (!desktopOnly) mobile.push(decl.value);
    });
  });
  assert.match(desktop.join(' '), /hsk-1-coffee-poster/);
  assert.match(mobile.join(' '), /radial-gradient/);
  assert.doesNotMatch(mobile.join(' '), /hsk-1-coffee-poster/);
});

// Simulate media events with deterministic hook slots, as in lesson-recovery-client.
function hooks() {
  const slots: unknown[] = [];
  let cursor = 0;
  const effects: (() => void)[] = [];
  return {
    render(fn: () => React.ReactNode) {
      cursor = 0;
      const tree = fn();
      effects.splice(0).forEach(effect => effect());
      return tree;
    },
    react: {
      ...React,
      useState<T>(initial: T | (() => T)) {
        const i = cursor++;
        if (!(i in slots)) slots[i] = typeof initial === 'function' ? (initial as () => T)() : initial;
        return [slots[i], (value: T | ((prev: T) => T)) => {
          slots[i] = typeof value === 'function' ? (value as (prev: T) => T)(slots[i] as T) : value;
        }];
      },
      useRef(initial: unknown) { return slots[cursor++] ??= { current: initial }; },
      useCallback(fn: unknown, deps: unknown[]) {
        const i = cursor++;
        const prev = slots[i] as { deps: unknown[]; fn: unknown } | undefined;
        if (prev && deps.every((v, j) => Object.is(v, prev.deps[j]))) return prev.fn;
        slots[i] = { deps, fn };
        return fn;
      },
      useEffect(effect: () => void | (() => void), deps: unknown[]) {
        const i = cursor++;
        const prev = slots[i] as { deps: unknown[]; cleanup?: () => void } | undefined;
        if (prev && deps.every((v, j) => Object.is(v, prev.deps[j]))) return;
        effects.push(() => { prev?.cleanup?.(); slots[i] = { deps, cleanup: effect() }; });
      },
    },
  };
}

type Props = { children?: React.ReactNode; className?: string; 'aria-pressed'?: boolean; 'aria-label'?: string;
  ref?: { current: unknown }; onClick?: () => void; onEnded?: () => void; onPause?: () => void;
  onError?: () => void; onPlaying?: () => void; onWaiting?: () => void };
function nodes(tree: React.ReactNode): React.ReactElement<Props>[] {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  return React.isValidElement<Props>(tree) ? [tree, ...nodes(tree.props.children)] : [];
}
const ui = {
  [resolve('components/ui/SelectField.tsx')]: { SelectField: () => null },
  [resolve('components/mascot/LaoshiMessage.tsx')]: { LaoshiMessage: () => null },
};

test('selecting a line is not playback; pause, buffering, end and errors clear Playing without closing the player', async t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.assign(globalThis, { window: Object.assign(new EventTarget(), { location: { href: 'https://example.test/' } }) });
  t.after(() => previous ? Object.defineProperty(globalThis, 'window', previous) : Reflect.deleteProperty(globalThis, 'window'));
  const h = hooks();
  const { ListeningPractice } = await esmock.strict(resolve(practice), {
    ...ui, react: { ...h.react, useEffect() {} },
    [resolve('app/learn/hsk/listening/speaking-studio.tsx')]: { SpeakingStudio: () => null },
  });
  const episode = listeningEpisodes[0];
  const render = () => nodes(h.render(() => ListeningPractice({
    episode, words: [], audioUrl: '/full.mp3', lineAudioUrls: ['/1.mp3', '/2.mp3', '/3.mp3', '/4.mp3'],
    initialAttempt: { id: 'done', firstAnswers: [0, 0] }, canSave: false,
  })));
  const audio = { src: '', pause() {}, play: () => new Promise<void>(() => {}) };
  const line = () => render().find(n => n.props['aria-label'] === 'Selected dialogue line')!.props;
  line().ref!.current = audio;
  render().find(n => n.props.children === 'Guided Review')!.props.onClick!();

  // Exercise the real deferred component with the parent props and a stub for the styled select.
  const { default: review } = await esmock.strict(resolve('app/learn/hsk/listening/guided-review.tsx'), ui);
  const clue = () => {
    const panel = render().find(n => 'replay' in n.props);
    assert.ok(panel);
    const buttons = nodes(review(panel.props));
    return buttons.find(n => n.props.className === 'listening-clue-btn')!.props;
  };
  clue().onClick!();
  assert.equal(clue()['aria-pressed'], false, 'waiting for playback');
  for (const event of ['onWaiting', 'onPause', 'onEnded', 'onError'] as const) {
    line().onPlaying!();
    assert.equal(clue().children, 'Playing line 2');
    assert.equal(clue()['aria-pressed'], true);
    line()[event]!();
    assert.equal(clue().children, 'Replay line 2');
    assert.equal(clue()['aria-pressed'], false);
    assert.ok(render().some(n => n.props.className === 'listening-line-bar-title'));
  }
});

test('a stalled pronunciation can be retried; an abandoned request cannot stop the retry', async t => {
  const h = hooks();
  const { AudioPromptPlayer } = await esmock.strict(resolve('components/exam/AudioPromptPlayer.tsx'), { react: h.react });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const attempts: (() => void)[] = [];
  const audio = {
    currentTime: 0, playbackRate: 1, paused: true,
    pause() { this.paused = true; }, load() {},
    play() { this.paused = false; return new Promise<void>(done => attempts.push(done)); },
  };
  const render = () => nodes(h.render(() => AudioPromptPlayer({ audioUrl: '/clip.mp3', speechText: '妈', label: 'Hear it' })));
  const media = () => render().find(n => n.type === 'audio')!.props;
  media().ref!.current = audio;
  const button = () => render().find(n => n.props.className?.includes('audio-prompt-play'))!.props;
  const label = () => React.Children.toArray(button().children).filter(v => typeof v === 'string').join('');
  button().onClick!();
  assert.match(label(), /loading/i);
  t.mock.timers.tick(15_000);
  assert.match(label(), /retry/i);
  assert.equal(audio.paused, true);
  button().onClick!();
  attempts[1]();
  await Promise.resolve();
  media().onPlaying!();
  assert.match(label(), /pause/i);
  attempts[0]();
  await Promise.resolve();
  assert.equal(audio.paused, false);
  media().onWaiting!();
  assert.match(label(), /loading/i);
  media().onPlaying!();
  assert.match(label(), /pause/i);
  t.mock.timers.tick(15_000);
  assert.match(label(), /pause/i);
  media().onEnded!();
  assert.equal(label(), 'Hear it');
});
