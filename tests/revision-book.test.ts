import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { paginateRevisionBlocks } from "../lib/revision-pagination";
import { revisionSections } from "../components/study/revision-content";
import { allCourseLessons } from "../lib/chinese-course";

test("revision pages keep each topic and complete study block together", () => {
  const heights = [[180, 180, 140, 120], [], [700, 100, 100], [20]];
  const pages = paginateRevisionBlocks(heights, 400);
  assert.deepEqual(pages, [
    { section: 0, start: 0, end: 2 }, { section: 0, start: 2, end: 4 },
    { section: 2, start: 0, end: 1 }, { section: 2, start: 1, end: 3 },
    { section: 3, start: 0, end: 1 },
  ]);
  for (let section = 0; section < heights.length; section++) {
    assert.deepEqual(pages.filter(page => page.section === section).flatMap(page => Array.from({ length: page.end - page.start }, (_, index) => page.start + index)), heights[section].map((_, index) => index));
  }
  assert.deepEqual(paginateRevisionBlocks([], 400), []);
});

test("revision pagination uses the space below each heading and only counts gaps between blocks", () => {
  assert.deepEqual(paginateRevisionBlocks([[50, 50], [50, 50]], [120, 119], 20), [
    { section: 0, start: 0, end: 2 },
    { section: 1, start: 0, end: 1 },
    { section: 1, start: 1, end: 2 },
  ]);
});

test("oversized revision blocks continue across consecutive pages", () => {
  assert.deepEqual(paginateRevisionBlocks([[40, 250, 40, 40]], 100, 10, [[1, 3, 1, 1]]), [
    { section: 0, start: 0, end: 1 },
    { section: 0, start: 1, end: 2, continuation: { column: 0, count: 3 } },
    { section: 0, start: 1, end: 2, continuation: { column: 1, count: 3 } },
    { section: 0, start: 1, end: 2, continuation: { column: 2, count: 3 } },
    { section: 0, start: 2, end: 4 },
  ]);
});

test("revision books retain every lesson's vocabulary, explanations and recap", () => {
  const escape = (value: string) => renderToStaticMarkup(createElement("span", null, value)).slice(6, -7);
  for (const lesson of allCourseLessons) {
    const sections = revisionSections(lesson);
    const section = (id: string) => sections.find(value => value.id === id);
    assert.equal(new Set(sections.map(value => value.id)).size, sections.length);
    assert.equal(section("vocabulary")?.blocks.length, lesson.words.length);
    assert.equal(section("goals")?.blocks.length, lesson.goals.length);
    assert.equal(sections.at(-1)?.id, "recap");
    const html = sections.flatMap(value => value.blocks.map(block => renderToStaticMarkup(block.content))).join("");
    for (const word of lesson.words) for (const value of [word.hanzi, word.pinyin, word.meaning, word.example?.zh, word.example?.en]) if (value) assert.ok(html.includes(escape(value)), `${lesson.slug}: ${value}`);
    for (const point of lesson.grammar ?? []) {
      for (const value of [point.title, point.formula, point.summary, point.watchOut, ...point.examples.flatMap(example => [example.zh, example.pinyin, example.en])]) if (value) assert.ok(html.includes(escape(value)), `${lesson.slug}: ${value}`);
    }
    for (const phrase of lesson.phrases ?? []) for (const value of [phrase.chinese, phrase.pinyin, phrase.english, phrase.context]) assert.ok(html.includes(escape(value)));
    if (lesson.phonetics) assert.ok(html.includes(escape(lesson.phonetics.tipBody)));
    if (lesson.pattern) assert.ok(html.includes(escape(lesson.pattern.noteBody)));
  }
});
