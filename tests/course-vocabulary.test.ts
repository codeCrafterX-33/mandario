import assert from "node:assert/strict";
import test from "node:test";
import { hsk1Lessons } from "../lib/chinese-course";
import {
  buildCourseVocabularyEntries,
  filterVocabularyEntries,
  getCourseLessonDecks,
  parseVocabularyQuery,
} from "../lib/course-vocabulary";

test("buildCourseVocabularyEntries covers all 12 HSK 1 lessons in ascending order with Cloudinary audio", () => {
  const entries = buildCourseVocabularyEntries("hsk-1");
  assert.ok(entries.length >= 160, `Expected >= 160 HSK 1 vocab items, got ${entries.length}`);

  const lessonNumbers = new Set(entries.map((e) => e.lessonNumber));
  assert.deepEqual(
    Array.from(lessonNumbers).sort((a, b) => (a ?? 0) - (b ?? 0)),
    hsk1Lessons.map((l) => l.number),
  );

  for (const entry of entries) {
    assert.equal(entry.trackId, "hsk-1");
    assert.equal(entry.hskLevel, 1);
    assert.ok(
      entry.audioUrl?.startsWith("https://res.cloudinary.com/") && entry.audioUrl.endsWith(".mp3"),
      `Expected Cloudinary MP3 URL for ${entry.hanzi}, got ${entry.audioUrl}`,
    );
  }
});

test("filterVocabularyEntries returns exact lesson-ordered words and deduplicates unfiltered view", () => {
  const allEntries = buildCourseVocabularyEntries();
  const l1Deck = filterVocabularyEntries(allEntries, {
    selectedLevel: 1,
    selectedTrack: "hsk-1",
    selectedLesson: 1,
    query: "",
  });

  assert.equal(l1Deck.length, hsk1Lessons[0].words.length);
  assert.deepEqual(
    l1Deck.map((w) => w.hanzi),
    hsk1Lessons[0].words.map((w) => w.hanzi),
  );

  // Unfiltered view deduplicates overlapping hanzi across tracks (e.g. 你好)
  const unfiltered = filterVocabularyEntries(allEntries, {
    selectedLevel: "all",
    selectedTrack: "all",
    selectedLesson: "all",
    query: "",
  });
  const nihaoMatches = unfiltered.filter((w) => w.hanzi === "你好");
  assert.equal(nihaoMatches.length, 1);
  assert.equal(nihaoMatches[0].trackId, "hsk-1");
});

test("parseVocabularyQuery validates level, track, and lesson query params", () => {
  assert.deepEqual(parseVocabularyQuery({ track: "hsk-1", lesson: "12" }), {
    level: undefined,
    track: "hsk-1",
    lesson: 12,
  });
  assert.deepEqual(parseVocabularyQuery({ level: "3" }), {
    level: 3,
    track: undefined,
    lesson: undefined,
  });
  assert.deepEqual(parseVocabularyQuery({ track: "invalid", lesson: "999", level: "9" }), {
    level: undefined,
    track: undefined,
    lesson: undefined,
  });

  assert.equal(getCourseLessonDecks("hsk-1").length, 12);
  assert.equal(getCourseLessonDecks("elementary-1").length, 30);
});
