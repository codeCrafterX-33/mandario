import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { chapterAudio, miniCourseShelf, timeAndDatesCourse as course } from "../lib/mini-course-catalog";

test("Time and Dates has five Daily Life chapters with complete practice and audio handoff", () => {
  const handoff = readFileSync("docs/time-and-dates-audio-handoff.md", "utf8");
  const ids = course.chapters.map(c => c.id);
  assert.equal(new Set(ids).size, 5);
  const item = miniCourseShelf("Daily Life", { "mini-courses/time-and-dates": [...ids, "final-quiz"] }).available.find(i => i.course.id === course.id);
  assert.ok(item?.mastered);
  for (const ch of course.chapters) {
    const audio = chapterAudio(course, ch);
    assert.equal(ch.questions.length, 2);
    for (const q of ch.questions) assert.equal(q.options.filter(o => o === q.answer).length, 1);
    const word = ch.questions[1].clip;
    const clip = audio.entries[ch.examples.findIndex(e => e[1] === word)];
    assert.ok(clip && audio.practice);
    assert.deepEqual(readFileSync("public" + clip), readFileSync("public" + audio.practice));
    assert.ok(handoff.includes(`\`${ch.id}-practice.mp3\` | ${word} |`));
    assert.ok(handoff.includes(`\`${ch.id}-examples.mp3\` | ${ch.examples.map(e => e[1]).join("。")}。 |`));
    ch.examples.forEach(([, text, reading], i) => {
      assert.equal([...text].length, reading.split(" ").length);
      const name = `entries/${ch.id}-${String(i + 1).padStart(2, "0")}.mp3`;
      const row = handoff.split("\n").find(line => line.includes(`\`${name}\` | ${text} | ${reading} |`));
      assert.ok(row, name);
      assert.equal(row.includes("| Batch |"), !audio.entries[i]);
    });
  }
});
