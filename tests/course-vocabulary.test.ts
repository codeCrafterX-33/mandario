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
      sourceAudioUrl(entry.audioUrl)?.startsWith("https://res.cloudinary.com/") && sourceAudioUrl(entry.audioUrl)?.endsWith(".mp3"),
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

test('HSK 2 decks use level 2, taught lessons only, stable IDs, and published audio', () => {
  const entries = buildCourseVocabularyEntries('hsk-2');
  assert.deepEqual(getCourseLessonDecks('hsk-2').map(d => d.number), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.ok(entries.length >= 60);
  assert.ok(entries.every(e => e.hskLevel === 2 && e.trackId === 'hsk-2' && e.id.startsWith('course:hsk-2:') && sourceAudioUrl(e.audioUrl)?.includes('/hsk-2/')));
  const deck = filterVocabularyEntries(buildCourseVocabularyEntries(), {selectedLevel: 'all', selectedTrack: 'hsk-2', selectedLesson: 2, query: ''});
  assert.deepEqual(deck.map(e => e.hanzi), entries.filter(e => e.lessonNumber === 2).map(e => e.hanzi));
  assert.deepEqual(parseVocabularyQuery({track: 'hsk-2', lesson: '4'}), {track: 'hsk-2', lesson: 4, level: undefined});
  assert.equal(parseVocabularyQuery({track: 'hsk-2', lesson: '13'}).lesson, undefined);
});

test("vocabulary search accepts pinyin with or without tone marks", () => {
  const words = [
    { hskLevel: 1, hanzi: "你好", pinyin: "nǐ hǎo", english: "hello", audioUrl: null, trackId: "hsk-1" },
    { hskLevel: 1, hanzi: "再见", pinyin: "zàijiàn", english: "goodbye", audioUrl: null, trackId: "hsk-1" },
  ];
  for (const selectedTrack of ["all", "hsk-1"] as const) {
    for (const query of ["ni hao", "NÍ HǍO", "你好", " HELLO "]) {
      assert.deepEqual(
        filterVocabularyEntries(words, { selectedLevel: "all", selectedTrack, selectedLesson: "all", query })
          .map(({ hanzi }) => hanzi),
        ["你好"],
      );
    }
  }
});

function sourceAudioUrl(url: string | null) {
  return url?.startsWith("/api/audio/vocabulary?")
    ? new URL(url, "https://mandario.test").searchParams.get("clip")
    : url;
}
