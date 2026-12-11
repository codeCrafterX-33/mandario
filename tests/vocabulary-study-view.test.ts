import assert from "node:assert/strict";
import test from "node:test";
import {
  getVocabularyReviewSchedule,
  isVocabularyReviewDue,
  selectVocabularyStudyDeck,
  vocabularyMasteryLabel,
} from "../lib/vocabulary-study-view";

const scope = { selectedLevel: "all", selectedTrack: "all", selectedLesson: "all", query: "" } as const;
const base = { hskLevel: 1, hanzi: "你好", pinyin: "nǐ hǎo", english: "hello", audioUrl: null, lessonNumber: 1 };
const canonical = { ...base, id: "hsk", trackId: "hsk-1" };
const alternate = { ...base, id: "elementary", trackId: "elementary-1" };
const fresh = { ...base, id: "bye", hanzi: "再见", pinyin: "zàijiàn", english: "goodbye", trackId: "hsk-1" };
const items = [alternate, canonical, fresh];
const state = { mastery: { elementary: 0, hsk: 4 }, savedWords: new Set(["再见"]), dueIds: new Set(["elementary"]) };
const ids = (rows: { id: string }[]) => rows.map(row => row.id);

test("review becomes due exactly at its server-scheduled instant, independent of mastery", () => {
  const now = Date.parse("2026-01-01T10:00:00.000Z");
  assert.equal(isVocabularyReviewDue(new Date(now - 1), now), true);
  assert.equal(isVocabularyReviewDue(new Date(now).toISOString(), now), true);
  assert.equal(isVocabularyReviewDue(new Date(now + 1), now), false);
  for (const date of [null, undefined, "invalid"]) assert.equal(isVocabularyReviewDue(date, now), false);
});

test("due chooses an actually due lesson ID before global word deduplication", () => {
  assert.deepEqual(ids(selectVocabularyStudyDeck(items, scope, "all", state)), ["hsk", "bye"]);
  assert.deepEqual(ids(selectVocabularyStudyDeck(items, scope, "due", state)), ["elementary"]);
  assert.deepEqual(selectVocabularyStudyDeck(items, { ...scope, selectedTrack: "hsk-1" }, "due", state), []);
  assert.deepEqual(selectVocabularyStudyDeck(items, { ...scope, selectedLevel: 2 }, "due", state), []);
  assert.deepEqual(selectVocabularyStudyDeck(items, { ...scope, query: "goodbye" }, "due", state), []);
});

test("saved matches Word Bank hanzi, and New excludes an attempted card even at zero mastery", () => {
  assert.deepEqual(ids(selectVocabularyStudyDeck(items, scope, "saved", state)), ["bye"]);
  assert.deepEqual(ids(selectVocabularyStudyDeck(items, scope, "new", state)), ["bye"]);
  const lesson = { ...scope, selectedTrack: "elementary-1", selectedLesson: 1 } as const;
  assert.deepEqual(selectVocabularyStudyDeck(items, lesson, "new", state), []);
  assert.deepEqual(ids(selectVocabularyStudyDeck([canonical, alternate], scope, "new", { ...state, mastery: { hsk: 0 } })), []);
});

test("mastery labels distinguish never practiced, learning, familiar and mastered", () => {
  assert.deepEqual([undefined, 0, 1, 2, 3, 4, 5].map(vocabularyMasteryLabel), [
    "New", "Learning", "Learning", "Learning", "Familiar", "Familiar", "Mastered",
  ]);
});

test("Saved lists one card per saved word, while respecting the selected scope", () => {
  const otherLevel = { ...canonical, id: "second-level", hskLevel: 2, trackId: "hsk-2" };
  const savedState = { ...state, savedWords: new Set(["你好", "再见"]) };
  const all = selectVocabularyStudyDeck([alternate, canonical, fresh, otherLevel], scope, "saved", savedState);
  assert.deepEqual(ids(all), ["hsk", "bye"]);
  const levelTwo = { ...scope, selectedLevel: 2 } as const;
  assert.deepEqual(ids(selectVocabularyStudyDeck([canonical, otherLevel], levelTwo, "saved", savedState)), ["second-level"]);
});

test("an attempted vocabulary word cannot be both Due and New through an unattempted duplicate", () => {
  const progress = { ...state, mastery: { elementary: 1 } };
  assert.deepEqual(ids(selectVocabularyStudyDeck(items, scope, "due", progress)), ["elementary"]);
  assert.deepEqual(ids(selectVocabularyStudyDeck(items, scope, "all", progress)), ["elementary", "bye"]);
  assert.deepEqual(ids(selectVocabularyStudyDeck(items, scope, "new", progress)), ["bye"]);
  const exactTrack = { ...scope, selectedTrack: "hsk-1" } as const;
  assert.deepEqual(ids(selectVocabularyStudyDeck(items, exactTrack, "new", progress)), ["hsk", "bye"]);
});

test("an open session discovers the next review as soon as its deadline arrives", () => {
  const schedule = { first: 1000, later: 3000, invalid: NaN };
  const before = getVocabularyReviewSchedule(schedule, 999);
  assert.deepEqual([...before.dueIds], []);
  assert.equal(before.nextDueAt, 1000);
  const after = getVocabularyReviewSchedule(schedule, 1000);
  assert.deepEqual([...after.dueIds], ["first"]);
  assert.equal(after.nextDueAt, 3000);
  assert.equal(getVocabularyReviewSchedule(schedule, 3000).nextDueAt, null);
});
