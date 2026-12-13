import assert from 'node:assert/strict';
import { test } from 'node:test';
import path from 'node:path';
import esmock from 'esmock';
import * as React from 'react';
import { chineseLessons, courseTracks } from '../lib/chinese-course';
import { CourseWordOutbox } from '../lib/course-word-outbox';
import { savedWordsStorageKey } from '../lib/chinese-tones';
import { courseProgressStorageKey } from '../lib/chinese-course-progress';

// Exercise the component's effects and event handlers with deterministic storage and transport.
async function harness(initialActivity?: string, lesson = chineseLessons[0], stored = new Map<string, string>(), userId = 'learner-a') {
  const slots: unknown[] = [];
  let cursor = 0;
  let effects: (() => void)[] = [];
  const depsEqual = (a: unknown[], b: unknown[]) => a?.length === b?.length && a.every((v, i) => Object.is(v, b[i]));
  const hooks = {
    useState<T>(initial: T | (() => T)) {
      const i = cursor++;
      if (!(i in slots)) slots[i] = typeof initial === 'function' ? (initial as () => T)() : initial;
      return [slots[i], (value: T | ((previous: T) => T)) => {
        slots[i] = typeof value === 'function' ? (value as (previous: T) => T)(slots[i] as T) : value;
      }];
    },
    useRef<T>(initial: T) { const i = cursor++; return slots[i] ??= { current: initial }; },
    useEffect(effect: () => void, deps: unknown[]) {
      const i = cursor++;
      const previous = slots[i];
      if (!Array.isArray(previous) || !depsEqual(previous, deps)) { slots[i] = deps; effects.push(effect); }
    },
  };
  const storage = {
    get length() { return stored.size; },
    key: (i: number) => [...stored.keys()][i] ?? null,
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => { stored.set(key, value); },
    removeItem: (key: string) => { stored.delete(key); },
  };
  const outbox = new CourseWordOutbox('learner-a', () => storage);
  const pendingWords = () => outbox.pending();
  const windowTarget = new EventTarget();
  const old = Object.fromEntries(['window', 'localStorage', 'sessionStorage', 'fetch', 'React'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  let reads = 0;
  let resolveRead: (value: unknown) => void = () => {};
  const saves: unknown[] = [];
  Object.assign(globalThis, { window: windowTarget, localStorage: storage, sessionStorage: storage, React,
    fetch: async (_url: string, options?: {method?: string}) => {
      if (options?.method === 'POST') return { ok: true };
      reads++;
      if (reads === 1) throw new Error('offline');
      return new Promise(resolve => { resolveRead = resolve; });
    },
  });
  const root = process.cwd();
  const mock: Record<string, unknown> = {
    react: hooks,
    [path.join(root, 'components/learn/useCourseSave.ts')]: { useCourseSave: () => ({ save: stableSave, saveState: 'idle', retrySave() {}, pendingWords }) },
  };
  mock[path.join(root, 'components/mascot/LaoshiMascot.tsx')] = { LaoshiMascot: () => null };
  mock[path.join(root, 'components/learn/steps/shared.tsx')] = { PinyinProvider: () => null, RubyText: () => null };
  for (const name of ['PhoneticsLab', 'WordPocket', 'GrammarNotes', 'PatternPlayground', 'Conversation', 'CharacterLab', 'SentenceBuilder', 'ExerciseWorkbook', 'DailyPhrases', 'Challenge', 'WritingPractice']) {
    mock[path.join(root, `components/learn/steps/${name}.tsx`)] = { [name]: () => null };
  }
  function stableSave(value: unknown) { saves.push(value); }
  const { LessonStudio } = await esmock.strict(path.join(root, 'components/learn/LessonStudio.tsx'), mock);
  const render = () => { cursor = 0; const tree = LessonStudio({ lesson, userId, initialActivity }); const pending = effects; effects = []; pending.forEach(effect => effect()); return tree; };
  const settle = () => new Promise(resolve => setImmediate(resolve));
  type MockProps = { children?: React.ReactNode; role?: string; variant?: string; className?: string; onClick?: () => void };
  const nodes = (tree: React.ReactNode): React.ReactElement<MockProps>[] => Array.isArray(tree)
    ? tree.flatMap(nodes) : React.isValidElement<MockProps>(tree) ? [tree, ...nodes(tree.props.children)] : [];
  const active = (tree: React.ReactNode) => nodes(tree).find(n => n.props.className === 'learn-panel')?.key;
  return { lesson, render, settle, stored, saves, nodes, active, outbox,
    retry() { windowTarget.dispatchEvent(new Event('online')); },
    resolve(progress: unknown) { resolveRead({ ok: true, json: async () => ({ authenticated: true, userId: 'learner-a', progress, savedWords: [] }) }); },
    restore() { for (const [key, descriptor] of Object.entries(old)) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else Reflect.deleteProperty(globalThis, key); } },
  };
}

test('only progress waits; a deep-linked activity and Back are ready before sync and on retry', async () => {
  const step = chineseLessons[0].steps[1].id;
  const h = await harness(step);
  try {
    const render = () => {
      const tree = h.render();
      assert.equal(h.active(tree), `${step}-0`);
      assert.ok(h.nodes(tree).some(n => n.props.className === 'learn-back'));
      return h.nodes(tree).some(n => n.props.variant === 'stamp');
    };
    assert.equal(render(), true);
    await h.settle();
    assert.equal(render(), false); // Offline: reveal device state and retry.
    h.retry();
    assert.equal(render(), true);
    h.resolve({ [h.lesson.slug]: [h.lesson.steps[0].id] });
    await h.settle();
    assert.equal(render(), false);
  } finally { h.restore(); }
});

test('failed lesson load keeps new stamps account-scoped and retries without moving the learner', async () => {
  const h = await harness();
  try {
    h.render(); await h.settle();
    let tree = h.render();
    assert.ok(h.nodes(tree).some(n => n.props?.role === 'alert'));
    const next = h.nodes(tree).find(n => n.type === 'button' && n.props.className === 'learn-action');
    assert.ok(next?.props.onClick);
    next.props.onClick();
    tree = h.render();
    assert.deepEqual(h.saves[0], { type: 'step', lessonSlug: h.lesson.slug, stepId: h.lesson.steps[0].id });
    assert.deepEqual(JSON.parse(h.stored.get(courseProgressStorageKey('learner-a'))!)[h.lesson.slug], [h.lesson.steps[0].id]);
    assert.equal(h.stored.has(courseProgressStorageKey()), false);
    const active = h.active(tree);
    h.retry(); h.resolve({ [h.lesson.slug]: h.lesson.steps.slice(0, 3).map(s => s.id) }); await h.settle();
    assert.equal(h.active(h.render()), active);
    assert.ok(!h.nodes(h.render()).some(n => n.props?.role === 'alert'));
  } finally { h.restore(); }
});

test('account load resumes the first unfinished step and respects explicit activity links', async () => {
  for (const explicit of [undefined, chineseLessons[0].steps[1].id]) {
    const h = await harness(explicit);
    try {
      h.render(); await h.settle(); h.retry();
      h.resolve({ [h.lesson.slug]: h.lesson.steps.slice(0, 3).map(s => s.id) }); await h.settle();
      assert.equal(h.active(h.render()), `${explicit ?? h.lesson.steps[3].id}-0`);
    } finally { h.restore(); }
  }
});


test('account load preserves a durable Word Bank edit across a new lesson mount', async () => {
  const h = await harness();
  const word = { hanzi: '你好', pinyin: 'nǐ hǎo', meaning: 'hello' };
  try {
    h.outbox.enqueue({ type: 'word', action: 'save', word });
    h.render(); await h.settle(); h.retry();
    // A write can be acknowledged while a GET begun earlier is still outstanding.
    await h.outbox.flush(async () => {});
    h.resolve({}); await h.settle();
    assert.deepEqual(JSON.parse(h.stored.get(savedWordsStorageKey('learner-a')) ?? '[]'), [word]);
  } finally { h.restore(); }
});

test('refresh returns to the active HSK 6 writing activity without overriding explicit links or other accounts', async () => {
  const final = courseTracks['hsk-6'].lessons.at(-1)!, step = final.steps.find(s=>s.kind==='writing')!;
  const storage = new Map<string,string>();
  const h = await harness(undefined,final,storage);
  try {
    h.render(); await h.settle();
    const trail = h.nodes(h.render()).find(n=>n.props.className==='learn-trail');
    const target = h.nodes(trail).find(n=>n.type==='button' && h.nodes(n).some(c=>c.props.className==='learn-trail-label' && c.props.children===step.title));
    assert.ok(target?.props.onClick);
    target.props.onClick();
    assert.equal(h.active(h.render()),step.id+'-0');
  } finally {h.restore();}
  for(const [explicit,user,expected] of [[undefined,'learner-b',final.steps[0].id],[undefined,'learner-a',step.id],[final.steps[1].id,'learner-a',final.steps[1].id]] as const) {
    const restored = await harness(explicit,final,storage,user);
    try { restored.render();await restored.settle();assert.equal(restored.active(restored.render()),expected+'-0'); }
    finally {restored.restore();}
  }
});
