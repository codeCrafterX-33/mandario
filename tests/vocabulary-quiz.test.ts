import assert from "node:assert/strict";
import test from "node:test";
import {
  buildVocabularyQuizOptions,
  resolveSelectedQuizAnswer,
  type QuizVocabItem,
} from "../lib/vocabulary-quiz";

const library: QuizVocabItem[] = [
  { id: "v1", hskLevel: 1, english: "hello" },
  { id: "v2", hskLevel: 1, english: "thank you" },
  { id: "v3", hskLevel: 1, english: "goodbye" },
  { id: "v4", hskLevel: 1, english: "sorry" },
  { id: "v5", hskLevel: 2, english: "happy" },
];

test("uses wider library distractors when filtered down to a single word", () => {
  const result = buildVocabularyQuizOptions(library[0], [library[0]], library);
  assert.equal(result.canScore, true);
  assert.equal(result.options.length, 4);
  assert.ok(result.options.includes("hello"));
  assert.equal(new Set(result.options).size, 4);
});

test("disables quiz scoring when the wider library lacks distinct distractors", () => {
  const singleMeaningLibrary: QuizVocabItem[] = [
    { id: "v1", hskLevel: 1, english: "hello" },
    { id: "v2", hskLevel: 1, english: "hello" },
  ];

  const result = buildVocabularyQuizOptions(
    singleMeaningLibrary[0],
    [singleMeaningLibrary[0]],
    singleMeaningLibrary,
  );
  assert.equal(result.canScore, false);
  assert.deepEqual(result.options, ["hello"]);
});

test("resets stale quiz selection when searching changes the displayed question", () => {
  const selection = { promptId: "v1", option: "hello" };
  assert.equal(resolveSelectedQuizAnswer(selection, "v1"), "hello");
  assert.equal(resolveSelectedQuizAnswer(selection, "v2"), null);
  assert.equal(resolveSelectedQuizAnswer(selection, null), null);
});


test("quiz choices stay stable within a round and vary across repeat rounds", () => {
  const rounds = Array.from({length: 8}, (_, round) => buildVocabularyQuizOptions(library[0], library, library, round));
  assert.deepEqual(rounds[0], buildVocabularyQuizOptions(library[0], library, library, 0));
  assert.ok(new Set(rounds.map(result => result.options.join('|'))).size > 1);
  for (const result of rounds) {
    assert.ok(result.options.includes(library[0].english));
    assert.equal(new Set(result.options).size, result.options.length);
  }
});
