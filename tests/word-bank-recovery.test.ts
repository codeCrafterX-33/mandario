import assert from "node:assert/strict";
import { test } from "node:test";
import path from "node:path";
import esmock from "esmock";
import * as React from "react";
import { savedWordsStorageKey, type SavedWordEntry } from "../lib/chinese-tones";
import type { CourseWordWrite } from "../lib/course-word-outbox";

test("the standalone Word Bank applies account edits before replacing the local copy", async () => {
  const original = { hanzi: "学", pinyin: "xué", meaning: "learn" };
  const pending = { hanzi: "书", pinyin: "shū", meaning: "book" };
  const writes: CourseWordWrite[] = [{ type: "word", action: "save", word: pending }];
  const saves: CourseWordWrite[] = [];
  const expectedKeys: unknown[] = [];
  const stored = new Map<string, string>();
  let effects: (() => void)[] = [];
  const state: unknown[] = [];
  let index = 0;
  const prior = Object.fromEntries(["localStorage", "React"].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const once = new Set<number>();
  const flush = () => { const queued = effects; effects = []; queued.forEach(fn => fn()); };
  const Deck: React.FC<{ words: SavedWordEntry[]; onRemove(word: SavedWordEntry): void }> = () => null;
  Object.assign(globalThis, { React,
    localStorage: { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => stored.set(key, value) },
  });
  try {
    const { WordBank } = await esmock.strict(path.resolve("components/learn/WordBank.tsx"), {
      react: {
        useState(value: unknown) {
          const i = index++;
          if (!(i in state)) state[i] = value;
          return [state[i], (next: unknown) => { state[i] = next; }];
        },
        useEffect(fn: () => void) {
          const i = index++;
          if (once.has(i)) return;
          once.add(i);
          effects.push(fn);
        },
      },
      [path.resolve("components/learn/SavedWordsDeck.tsx")]: { SavedWordsDeck: Deck },
      [path.resolve("components/learn/word-bank.module.css")]: { default: { book: "book" } },
      [path.resolve("components/learn/useCourseSave.ts")]: {
        useCourseSave(userId: unknown) {
          expectedKeys.push(userId);
          return { save: (write: CourseWordWrite) => saves.push(write), pendingWords: () => writes, retrySave() {}, saveState: "idle" };
        },
      },
    });
    const render = () => { index = 0; return WordBank({ initialWords: [original], userId: "learner-a" }); };
    render();
    flush();
    const after = render();
    const deck = React.Children.toArray(after.props.children).flatMap(node => React.isValidElement<{ children?: React.ReactNode }>(node) ? React.Children.toArray(node.props.children) : []).find(node => React.isValidElement<React.ComponentProps<typeof Deck>>(node) && node.type === Deck);
    assert.ok(React.isValidElement<React.ComponentProps<typeof Deck>>(deck));
    assert.deepEqual(deck.props.words, [original, pending]);
    assert.deepEqual(JSON.parse(stored.get(savedWordsStorageKey("learner-a")) ?? "[]"), [original, pending]);
    deck.props.onRemove(original);
    assert.deepEqual(saves, [{ type: "word", action: "remove", word: original }]);
    assert.deepEqual(expectedKeys, ["learner-a", "learner-a"]);
  } finally {
    for (const [key, descriptor] of Object.entries(prior)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
