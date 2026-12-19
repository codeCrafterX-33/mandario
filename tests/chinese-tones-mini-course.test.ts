import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { tonesCourse } from "../lib/mini-course-catalog";
import { pitchPaths } from "../lib/mini-course-pitch";

test("tone lessons pair every syllable with a contour and every audio target with a batch entry", () => {
  const queue = readFileSync("docs/chinese-tones-audio-handoff.md", "utf8");
  const targets = new Set<string>();
  for (const { id, examples, questions } of tonesCourse.chapters) {
    const sequence = examples.map(([, word]) => word).join("。");
    function check(file: string, text: string) {
      assert.ok(queue.includes(`| \`${file}.mp3\` | ${text} |`), file);
      targets.add(file);
    }
    examples.forEach(([, word, reading], i) => {
      assert.equal(pitchPaths(reading).length, word.length);
      check(`entries/${id}-${String(i + 1).padStart(2, "0")}`, word);
    });
    check(`${id}-examples`, sequence + "。");
    assert.equal(questions.length, 2);
    for (const q of questions) assert.ok(q.options.includes(q.answer));
    const clip = questions[1].clip;
    assert.ok(clip && examples.some(([, word]) => word === clip));
    check(`${id}-practice`, clip);
  }
  assert.equal(targets.size, 44);
});

test("tone shapes distinguish the four tones, neutral endings and low third tones", () => {
  assert.equal(new Set(pitchPaths("mā má mǎ mà ma").map(({ path }) => path)).size, 5);
  assert.notEqual(pitchPaths("mǐ")[0].path, pitchPaths("mǐ fàn")[0].path);
});
