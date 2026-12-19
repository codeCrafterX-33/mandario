import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { chapterAudio, miniCourses, pinyinCourse } from "../lib/mini-course-catalog";
import { miniCourseExampleAt } from "../lib/chinese-number-audio-cues";

test("Mastering Pinyin covers eight chapters, each with a reading and a listening check", () => {
  assert.equal(pinyinCourse.chapters.length, 8);
  for (const chapter of pinyinCourse.chapters) {
    assert.equal(chapter.examples.length, 6);
    assert.equal(chapter.questions.length, 2);
    for (const q of chapter.questions) {
      assert.equal(q.options.filter(option => option === q.answer).length, 1);
    }
    const clips = chapterAudio(pinyinCourse, chapter);
    const index = chapter.examples.findIndex(([, word]) => word === chapter.questions[1].clip);
    assert.ok(index >= 0 && clips.entries[index] && clips.practice);
    assert.deepEqual(readFileSync("public" + clips.practice), readFileSync("public" + clips.entries[index]));
  }
});

test("mini-courses expose only available recordings and timed sequences", () => {
  for (const course of miniCourses) {
    for (const chapter of course.chapters) {
      const { entries, sequence, practice } = chapterAudio(course, chapter);
      assert.equal(Boolean(sequence), entries.every(Boolean));
      for (const url of [...entries, sequence, practice]) {
        if (url) assert.ok(readFileSync("public" + url).length > 0, url);
      }
      if (sequence) {
        assert.equal(miniCourseExampleAt(chapter.id, entries.length, 0), 0);
        assert.equal(miniCourseExampleAt(chapter.id, entries.length, 600), entries.length - 1);
      }
    }
  }
});
