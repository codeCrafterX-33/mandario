import assert from "node:assert/strict";
import { resolve } from "node:path";
import test from "node:test";
import * as React from "react";
import esmock from "esmock";
type Props = { children?: React.ReactNode; onClick?(): void | Promise<void> };
function nodes(node: React.ReactNode): React.ReactElement<Props>[] {
  if (Array.isArray(node)) return node.flatMap(nodes);
  return React.isValidElement<Props>(node) ? [node, ...nodes(node.props.children)] : [];
}
function textOf(node: React.ReactNode): string {
  if (Array.isArray(node)) return node.map(textOf).join("");
  return React.isValidElement<Props>(node)
    ? textOf(node.props.children)
    : typeof node === "string" || typeof node === "number"
      ? String(node)
      : "";
}
// Use the actual component's buttons, isolated from browser services and real exams.
test("retry after a failed start-reading transition only retries the transition", async () => {
  const state: unknown[] = [];
  let cursor = 0;
  let starts = 0;
  let submissions = 0;
  const windowProp = Object.getOwnPropertyDescriptor(globalThis, "window"),
    reactProp = Object.getOwnPropertyDescriptor(globalThis, "React");
  const now = Date.now(),
    expiresAt = new Date(now + 75_000).toISOString();
  const input = {
    id: "test-attempt",
    status: "IN_PROGRESS",
    progressRevision: 0,
    expiresAt,
    selectedAnswers: {},
    reviewQuestionIds: [],
    currentQuestionIndex: 0,
  };
  Object.assign(globalThis, { React, window: { clearTimeout() {}, location: { reload() {} } } });
  try {
    const { ExamEngine } = await esmock.strict(resolve("components/exam/ExamEngine.tsx"), {
      react: {
        useState(init: unknown) {
          const i = cursor++;
          if (!(i in state)) state[i] = typeof init === "function" ? init() : init;
          return [
            state[i],
            (v: unknown) => {
              state[i] = typeof v === "function" ? v(state[i]) : v;
            },
          ];
        },
        useRef(init: unknown) {
          const i = cursor++;
          return (state[i] ??= { current: init });
        },
        useEffect() {},
        useMemo(fn: () => unknown) {
          return fn();
        },
        useCallback: (fn: unknown) => fn,
      },
      "next/navigation": { useRouter: () => ({ push() {}, refresh() {} }) },
      [resolve("components/exam/ExamPaintedBackground.tsx")]: { ExamPaintedBackground: () => null },
      [resolve("components/exam/GlowingExamCard.tsx")]: { GlowingExamCard: () => null },
      [resolve("components/exam/ExamAudioProvider.tsx")]: { useOptionalExamAudio: () => null },
      [resolve("components/exam/useExamTimer.ts")]: {
        useExamTimer: () => ({
          remainingSeconds: 75,
          setRemainingSeconds() {},
          getNowMs: () => now,
          clockOffsetMs: 0,
        }),
      },
      [resolve("app/exam/[slug]/attempt/actions.ts")]: {
        resetAttemptForDevelopment() {},
        async saveAttemptProgress(_: unknown, start: boolean) {
          assert.equal(start, true);
          starts++;
          throw Error("Temporary connection failure");
        },
        async submitAttempt() {
          submissions++;
          return { status: "SUBMITTED", accepted: true };
        },
      },
    });
    const tree = () => {
      cursor = 0;
      return ExamEngine({
        initialAttempt: input,
        slug: "test",
        title: "Test",
        categoryTitle: "Test",
        durationSeconds: 100,
        allowPinyinToggle: false,
        showDeveloperReset: false,
        paperConfig: {
          code: "TEST",
          audioUrl: "/audio",
          listeningSeconds: 20,
          transferSeconds: 20,
          readingSeconds: 60,
        },
        questions: [
          {
            id: 1,
            section: "LISTENING",
            question: "Question?",
            options: ["A", "B"],
            pinyin: null,
            audioUrl: null,
          },
        ],
      });
    };
    async function click(matcher: RegExp) {
      const b = nodes(tree()).find((n) => n.type === "button" && matcher.test(textOf(n.props.children)));
      assert.ok(b?.props.onClick, "missing " + matcher);
      await b.props.onClick();
      await new Promise((r) => setImmediate(r));
    }
    await click(/^Start reading now/);
    await click(/^Start reading$/);
    assert.equal(starts, 1);
    await click(/^Retry/i);
    assert.equal(submissions, 0, "retrying the section change must never finalize the exam");
    assert.equal(starts, 2);
  } finally {
    for (const [k, p] of [
      ["window", windowProp],
      ["React", reactProp],
    ] as const) {
      if (p) Object.defineProperty(globalThis, k, p);
      else Reflect.deleteProperty(globalThis, k);
    }
  }
});

test("a lost save acknowledgement reconciles in the open tab; two-device differences require a choice before writing", async () => {
  const keys = ["window", "document", "React"] as const;
  const globals = keys.map((key) => Object.getOwnPropertyDescriptor(globalThis, key));
  const listeners = new EventTarget();
  const timers = new Map<number, () => void>();
  const storage = () => {
    const m = new Map<string, string>();
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => m.set(k, v),
      removeItem: (k: string) => m.delete(k),
    };
  };
  let ticker = 0,
    dirty = true,
    cursor = 0,
    revision = 0,
    drop = true,
    submits = 0;
  let holdSave: Promise<void> | undefined;
  const answers: Record<number, number> = {};
  const received: number[] = [];
  const now = Date.now(),
    expiresAt = new Date(now + 120_000).toISOString();
  const input = {
    id: "test-session",
    status: "IN_PROGRESS",
    progressRevision: 0,
    expiresAt,
    selectedAnswers: {},
    reviewQuestionIds: [],
    currentQuestionIndex: 0,
  };
  const questions = [1, 2].map((id) => ({
    id,
    section: "READING",
    question: `Q${id}`,
    options: ["A", "B", "C"],
    audioUrl: null,
    pinyin: null,
  }));
  const account = () => ({
    attemptId: input.id,
    expiresAt,
    status: "IN_PROGRESS",
    progressRevision: revision,
    savedState: { selectedAnswers: { ...answers }, currentQuestionIndex: 0, reviewQuestionIds: [] },
  });
  const win = {
    localStorage: storage(),
    sessionStorage: storage(),
    addEventListener: listeners.addEventListener.bind(listeners),
    removeEventListener: listeners.removeEventListener.bind(listeners),
    setTimeout(fn: () => void) {
      const i = ++ticker;
      timers.set(i, fn);
      return i;
    },
    clearTimeout(i: number) {
      timers.delete(i);
    },
    location: { href: "https://example.test/exam" },
    history: { state: {}, pushState() {} },
  };
  const values: unknown[] = [];
  type Memo = { deps: readonly unknown[]; value?: unknown; cleanup?: () => void };
  const memos = new Map<number, Memo>();
  let effects: Array<() => void> = [];
  const same = (a: readonly unknown[], b: readonly unknown[]) =>
    a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  function memo<T>(factory: () => T, deps: readonly unknown[]) {
    const slot = cursor++;
    let old = memos.get(slot);
    if (!old || !same(old.deps, deps)) {
      old = { deps, value: factory() };
      memos.set(slot, old);
    }
    return old.value as T;
  }
  const router = { push() {}, refresh() {} },
    getNowMs = () => now,
    setRemainingSeconds = () => {};
  Object.assign(globalThis, { React, window: win, document: new EventTarget() });
  try {
    const { ExamEngine } = await esmock.strict(resolve("components/exam/ExamEngine.tsx"), {
      react: {
        useState(init: unknown) {
          const i = cursor++;
          if (!(i in values)) values[i] = typeof init === "function" ? init() : init;
          return [
            values[i],
            (v: unknown) => {
              const next = typeof v === "function" ? v(values[i]) : v;
              if (!Object.is(next, values[i])) {
                values[i] = next;
                dirty = true;
              }
            },
          ];
        },
        useRef(init: unknown) {
          return (values[cursor++] ??= { current: init });
        },
        useMemo: memo,
        useCallback: (cb: unknown, d: unknown[]) => memo(() => cb, d),
        useEffect(fn: () => void | (() => void), d?: unknown[]) {
          const i = cursor++;
          const old = memos.get(i);
          if (d && old && same(old.deps, d)) return;
          const slot: Memo = { deps: d ?? [] };
          memos.set(i, slot);
          effects.push(() => {
            old?.cleanup?.();
            const clean = fn();
            if (clean) slot.cleanup = clean;
          });
        },
      },
      "next/navigation": { useRouter: () => router },
      [resolve("components/exam/ExamPaintedBackground.tsx")]: { ExamPaintedBackground: () => null },
      [resolve("components/exam/GlowingExamCard.tsx")]: { GlowingExamCard: () => null },
      [resolve("components/exam/ExamAudioProvider.tsx")]: { useOptionalExamAudio: () => null },
      [resolve("components/exam/useExamTimer.ts")]: {
        useExamTimer: () => ({ remainingSeconds: 120, setRemainingSeconds, getNowMs, clockOffsetMs: 0 }),
      },
      [resolve("app/exam/[slug]/attempt/actions.ts")]: {
        resetAttemptForDevelopment() {},
        async saveAttemptProgress(req: { baseRevision: number; selectedAnswers: Record<number, number> }) {
          received.push(req.baseRevision);
          if (holdSave) await holdSave;
          if (req.baseRevision !== revision) return { ...account(), accepted: false };
          for (const id of Object.keys(answers)) delete answers[Number(id)];
          Object.assign(answers, req.selectedAnswers);
          revision++;
          if (drop) {
            drop = false;
            throw new Error("connection lost after commit");
          }
          return { ...account(), accepted: true, rejectedQuestionIds: [] };
        },
        async submitAttempt() {
          submits++;
          throw Error("not part of this flow");
        },
      },
    });
    let tree: React.ReactNode;
    function render() {
      let guard = 0;
      while (dirty) {
        assert.ok(guard++ < 12, "render settled");
        dirty = false;
        cursor = 0;
        tree = ExamEngine({
          initialAttempt: input,
          slug: "test",
          title: "Test",
          categoryTitle: "Test",
          durationSeconds: 120,
          questions,
          showDeveloperReset: false,
          allowPinyinToggle: false,
        });
        const queue = effects;
        effects = [];
        queue.forEach((fn) => fn());
      }
      return tree;
    }
    async function settle() {
      await new Promise((r) => setImmediate(r));
      render();
    }
    async function chooseAnswer(option: number) {
      const radio = nodes(render()).find(
        (n) =>
          n.type === "input" &&
          (n.props as { type?: string }).type === "radio" &&
          (n.props as { value?: number }).value === option,
      );
      assert.ok(radio, "missing option " + option);
      const props = radio.props as { disabled: boolean; onChange(): void };
      assert.equal(props.disabled, false);
      props.onChange();
      await settle();
    }
    async function click(label: string) {
      const button = nodes(render()).find((n) => n.type === "button" && textOf(n.props.children) === label);
      assert.ok(button?.props.onClick, "missing " + label);
      await button.props.onClick();
      await settle();
    }
    async function fireAutosave() {
      const work = [...timers.values()];
      timers.clear();
      work.forEach((fn) => fn());
      await settle();
    }
    await chooseAnswer(0);
    await fireAutosave();
    assert.equal(revision, 1);
    assert.match(textOf(render()), /Retry saving answers/);
    await click("Retry saving answers");
    assert.deepEqual(received, [0, 0]);
    assert.doesNotMatch(textOf(render()), /Compare the answers|Retry saving answers/);
    assert.deepEqual(answers, { 1: 0 });
    // A second device changes the same answer and answers another question.
    answers[1] = 2;
    answers[2] = 1;
    revision++;
    await chooseAnswer(1);
    await fireAutosave();
    assert.match(textOf(render()), /Compare the answers/);
    assert.deepEqual(answers, { 1: 2, 2: 1 });
    const radios = nodes(render()).filter(
      (n) => n.type === "input" && (n.props as { type?: string }).type === "radio",
    );
    assert.ok(radios.length && radios.every((n) => (n.props as { disabled?: boolean }).disabled));
    await fireAutosave();
    assert.deepEqual(received, [0, 0, 1], "conflict cannot silently enqueue another save");
    const checkbox = nodes(render()).find(
      (n) => n.type === "input" && (n.props as { type?: string }).type === "checkbox",
    );
    assert.ok(checkbox);
    const choose = (checkbox.props as { onChange: (e: { target: { checked: boolean } }) => void }).onChange;
    choose({ target: { checked: true } });
    await settle();
    await click("Apply selected answers");
    await fireAutosave();
    assert.deepEqual(answers, { 1: 1, 2: 1 });
    assert.deepEqual(received, [0, 0, 1, 2]);
    assert.equal(submits, 0);
    // A deliberate 'keep saved' decision must survive a reload. Do not keep
    // offering a draft that the learner has explicitly rejected.
    answers[1] = 2;
    revision++;
    await chooseAnswer(0);
    await fireAutosave();
    const key = "mandario:exam-attempt:" + input.id;
    assert.ok(win.localStorage.getItem(key));
    await click("Keep saved answers");
    await fireAutosave();
    assert.deepEqual(answers, { 1: 2, 2: 1 });
    assert.equal(win.sessionStorage.getItem(key), null);
    assert.equal(win.localStorage.getItem(key), null);

    // An unrelated draft written by a different tab remains theirs.
    answers[1] = 0;
    revision++;
    await chooseAnswer(1);
    await fireAutosave();
    const other = JSON.stringify({
      ...JSON.parse(win.localStorage.getItem(key)!),
      selectedAnswers: { 2: 2 },
    });
    win.localStorage.setItem(key, other);
    await click("Keep saved answers");
    await fireAutosave();
    assert.equal(win.localStorage.getItem(key), other);

    // Reverting to the old saved answer while its replacement is in flight
    // must still enqueue a new save when that replacement commits.
    let release!: () => void;
    holdSave = new Promise(resolve => { release = resolve; });
    await chooseAnswer(1);
    await fireAutosave();
    await chooseAnswer(0);
    release();
    holdSave = undefined;
    await settle();
    assert.equal(answers[1], 1);
    await fireAutosave();
    assert.equal(answers[1], 0);

  } finally {
    keys.forEach((k, i) => {
      if (globals[i]) Object.defineProperty(globalThis, k, globals[i]!);
      else Reflect.deleteProperty(globalThis, k);
    });
  }
});

test("the saved sheet retains every other client's answers when filling blanks", async () => {
  const { reconcileExamAnswers } = await import("../lib/exam-attempt-storage");
  const saved = { currentQuestionIndex: 1, reviewQuestionIds: [2], selectedAnswers: { 1: 0, 2: 1 } };
  const local = { currentQuestionIndex: 0, reviewQuestionIds: [2, 3], selectedAnswers: { 1: 1, 3: "text" } };
  assert.deepEqual(reconcileExamAnswers(saved, local, [3]), {
    currentQuestionIndex: 0,
    reviewQuestionIds: [2, 3],
    selectedAnswers: { 1: 0, 2: 1, 3: "text" },
  });
  assert.deepEqual(saved.selectedAnswers, { 1: 0, 2: 1 });
});
