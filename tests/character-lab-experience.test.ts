import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import * as React from "react";
import esmock from "esmock";
import { characterLabHsk2CardExamples } from "../lib/character-lab-card-examples";
import { characterLabCatalogue } from "../lib/character-lab-corpus";
import { recordCharacterWritingOutcome, type CharacterWritingOutcome, type CharacterWritingProgress } from "../lib/character-lab-progress";

type ElementProps = {
  children?: React.ReactNode;
  className?: string;
  name?: string;
  value?: string;
  character?: {meaning?:string;cardExample?: {hanzi:string} | null};
  options?: Array<{ value: string; label: string }>;
  onClick?: () => void;
  onPractise?: () => void;
  onChange?: (event: { target: { value: string } }) => void;
  onValueChange?: (value: string) => void;
  onComplete?: (result: { misses: number; assisted: boolean; graded: boolean }) => void;
  mode?: string;
  type?: string;
};
type Element = React.ReactElement<ElementProps>;

function walk(node: React.ReactNode): Element[] {
  if (Array.isArray(node)) return node.flatMap(walk);
  return React.isValidElement<ElementProps>(node) ? [node, ...walk(node.props.children)] : [];
}
function textOf(node: React.ReactNode): string {
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (React.isValidElement<ElementProps>(node)) return textOf(node.props.children);
  return typeof node === "string" || typeof node === "number" ? String(node) : "";
}

test("level and lesson filters scope sessions, preserve search and share only the same glyph’s writing progress", async () => {
  const base = characterLabCatalogue.find(item => item.levels.length === 2)!;
  const lesson = base.lessons.find(item => item.level === 1)!;
  const selected = {...base, lessonSenses:{[lesson.slug]:{pinyin:"published reading",meaning:"published meaning",cardExample:null}}};
  const outside = characterLabCatalogue.find(item => item.levels.length === 1 && item.level === 1 && !item.lessonSlugs.includes(lesson.slug))!;
  const levelTwoOnly = characterLabCatalogue.find(item => item.levels.length === 1 && item.level === 2)!;
  const userId = "character-lab-learner";
  const recorded: Array<{ id: string; outcome: CharacterWritingOutcome }> = [];
  const testProgress: { current: CharacterWritingProgress } = { current: {} };
  const savedGlobals = new Map(["window", "React"].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const state: unknown[] = [];
  const initialized = new Set<number>();
  const executedEffects = new Set<number>();
  let queue: Array<() => void> = [];
  let cursor = 0;
  const Pad = () => null;
  const BrowseCard = () => null;
  const LessonFilter = () => null;
  Object.assign(globalThis, {
    React,
    window: {
      addEventListener() {}, removeEventListener() {}, setInterval() { return 1; }, clearInterval() {},
      requestAnimationFrame() { return 1; },
    },
  });
  try {
    const { CharacterLabExperience } = await esmock.strict(path.resolve("components/character-lab/CharacterLabExperience.tsx"), {
      react: {
        useEffect(callback: () => void) {
          const slot = cursor++;
          if (executedEffects.has(slot)) return;
          executedEffects.add(slot);
          queue.push(callback);
        },
        useMemo(factory: () => unknown) { cursor++; return factory(); },
        useState(initial: unknown) {
          const slot = cursor++;
          if (!initialized.has(slot)) {
            initialized.add(slot);
            state[slot] = typeof initial === "function" ? initial() : initial;
          }
          return [state[slot], (value: unknown) => { state[slot] = typeof value === "function" ? value(state[slot]) : value; }];
        },
        useRef(initial: unknown) {
          const slot = cursor++;
          if (!initialized.has(slot)) {
            initialized.add(slot);
            state[slot] = { current: initial };
          }
          return state[slot];
        },
      },
      [path.resolve("components/character-lab/CharacterPracticePad.tsx")]: { CharacterPracticePad: Pad },
      [path.resolve("components/character-lab/CharacterBrowseCard.tsx")]: { CharacterBrowseCard: BrowseCard },
      [path.resolve("components/ui/SelectField.tsx")]: { SelectField: LessonFilter },
      [path.resolve("components/character-lab/useCharacterWritingSync.ts")]: {
        useCharacterWritingSync(accountId: string, enabled: boolean) {
          assert.equal(accountId, userId);
          assert.equal(enabled, true);
          return {
            progress: testProgress.current, progressRef: testProgress, ready: true, status: "synced",
            recordOutcome(id: string, outcome: CharacterWritingOutcome, time: number) {
              recorded.push({ id, outcome });
              testProgress.current = recordCharacterWritingOutcome(testProgress.current, id, outcome, time);
            },
          };
        },
      },
    });
    function render() {
      cursor = 0;
      const tree = CharacterLabExperience({ catalogue: [selected, outside, levelTwoOnly], initialLesson: null, userId, syncEnabled: true });
      const effects = queue;
      queue = [];
      effects.forEach(callback => callback());
      return tree;
    }
    function click(tree: React.ReactNode, label: string) {
      const button = walk(tree).find(node => node.type === "button" && textOf(node.props.children).trim() === label);
      assert.ok(button?.props.onClick, `missing button: ${label}`);
      button.props.onClick();
    }
    const pad = (tree: React.ReactNode) => walk(tree).find(node => node.type === Pad)?.props;
    render(); // read account-scoped storage
    const count = () => textOf(walk(render()).find(node => node.props.className === "character-lab-count"));
    assert.equal(count(), "Showing 2 characters across all HSK 1 lessons.");
    const getFilter = (name: string) => walk(render()).find(node => node.type === LessonFilter && node.props.name === name);
    const filter = getFilter("lesson");
    assert.ok(filter?.props.onValueChange);
    filter.props.onValueChange(lesson.slug);
    assert.equal(count(), `Showing 1 character in ${lesson.title}.`);
    const search = walk(render()).find(node => node.type === "input" && node.props.type === "search");
    assert.ok(search?.props.onChange);
    search.props.onChange({ target: { value: outside.hanzi } });
    assert.equal(count(), `Showing 0 of 1 character in ${lesson.title}.`);
    assert.equal(walk(render()).filter(node => node.type === BrowseCard).length, 0);
    search.props.onChange({ target: { value: selected.hanzi } });
    assert.equal(count(), `Showing 1 of 1 character in ${lesson.title}.`);
    const cards = walk(render()).filter(node => node.type === BrowseCard);
    assert.equal(cards.length, 1);
    assert.equal(cards[0].props.character?.meaning, "published meaning");
    assert.ok(cards[0].props.onPractise);
    cards[0].props.onPractise();
    let tree = render();
    assert.equal(pad(tree)?.mode, "watch");
    click(tree, "Continue to tracing");
    tree = render();
    assert.equal(pad(tree)?.mode, "trace");
    pad(tree)?.onComplete?.({ misses: 0, assisted: false, graded: true });
    assert.equal(recorded.length, 0);
    click(tree, "Try from memory");
    tree = render();
    assert.equal(pad(tree)?.mode, "memory");
    assert.match(textOf(tree), /published meaningpublished reading/);
    assert.equal(walk(tree).some(node => node.props.className === "character-lab-prompt-hanzi"), false);
    pad(tree)?.onComplete?.({ misses: 0, assisted: false, graded: true });
    assert.deepEqual(recorded, [{ id: selected.id, outcome: "unaided" }]);
    click(render(), "See session results");
    assert.match(textOf(render()), /1 written unaided/);
    click(render(), "Back to Character Lab");
    const levelFilter = getFilter("level");
    assert.ok(levelFilter?.props.onValueChange);
    levelFilter.props.onValueChange("2");
    assert.equal(getFilter("lesson")?.props.value, "", "a lesson from HSK 1 must not remain selected");
    assert.ok(getFilter("lesson")?.props.options?.every(option => !option.value || option.value.startsWith("hsk2-")));
    assert.equal(count(), "Showing 1 of 2 characters across all HSK 2 lessons.", "preserve the search, not the old lesson");
    const sharedCard = walk(render()).find(node => node.type === BrowseCard);
    assert.equal(sharedCard?.props.character?.cardExample?.hanzi, characterLabHsk2CardExamples[selected.hanzi].hanzi, "shared cards must take their example from the selected level");
    assert.ok(sharedCard?.props.onPractise);
    sharedCard.props.onPractise();
    tree = render();
    assert.equal(pad(tree)?.mode, "memory", "a glyph written in HSK 1 should open in recall mode in HSK 2");
    pad(tree)?.onComplete?.({ misses: 0, assisted: true, graded: false });
    assert.equal(testProgress.current[selected.id]?.attempts, 1);
    assert.equal(recorded.length, 1, "switching levels and ungraded practice must not create a scored attempt");
  } finally {
    for (const [key, descriptor] of savedGlobals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
