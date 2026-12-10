import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { paginateRevisionBlocks } from "../lib/revision-pagination";
import { revisionSections } from "../components/study/revision-content";
import { allCourseLessons } from "../lib/chinese-course";

test("every HSK 1 revision book has a distinct illustration with accessible captions", () => {
  const sources = new Set<string>();
  for (const lesson of allCourseLessons.filter(lesson => lesson.trackId === "hsk-1")) {
    const pattern = revisionSections(lesson).find(section => section.id === "pattern");
    assert.ok(pattern, lesson.slug);
    const html = pattern.blocks.map(block => renderToStaticMarkup(block.content)).join("");
    const image = html.match(/<img src="(\/images\/mandario\/revision\/[^"]+\.webp)" alt="[^"]+"/);
    assert.ok(image, `${lesson.slug} is missing an illustration or alt text`);
    assert.ok(existsSync(new URL(`../public${image[1]}`, import.meta.url)), image[1]);
    assert.ok(!sources.has(image[1]), `Reused illustration: ${image[1]}`);
    sources.add(image[1]);
    assert.match(html, /<figcaption[^>]*>.*lang="zh-Hans"[^>]*>[^<]+<\/strong>.*lang="zh-Latn"[^>]*>[^<]+<\/span> · [^<]+<\/li>/);
  }
  assert.equal(sources.size, 12);
});

test("Elementary I and HSK 1 render illustrated examples in the intended sections", () => {
  const coverage = { "elementary-1": 0, "hsk-1": 0 };
  for (const lesson of allCourseLessons) {
    const track = lesson.trackId;
    if (track !== "elementary-1" && track !== "hsk-1") continue;
    coverage[track]++;
    const sections = revisionSections(lesson);
    const grammar = sections.find(section => section.id === "grammar");
    const pattern = sections.find(section => section.id === "pattern");
    const targets = track === "hsk-1" ? [pattern, grammar] : [lesson.slug === "your-first-hello" ? grammar : pattern];
    const sources = new Set<string>();
    for (const section of targets) {
      assert.ok(section, lesson.slug);
      const html = section.blocks.map(block => renderToStaticMarkup(block.content)).join("");
      const figures = html.match(/<figure\b.*?<\/figure>/g) ?? [];
      assert.equal(figures.length, 1, `${lesson.slug}: ${section.id}`);
      const image = figures[0].match(/<img src="(\/images\/mandario\/[^"]+\.webp)" alt="[^"]+" width="\d+" height="\d+"/);
      assert.ok(image, lesson.slug);
      assert.ok(existsSync(new URL(`../public${image[1]}`, import.meta.url)), image[1]);
      assert.match(figures[0], /<figcaption[^>]*>.*lang="zh-Hans"[^>]*>[^<]+<\/strong>.*lang="zh-Latn"[^>]*>[^<]+<\/span> · [^<]+<\/li>/);
      sources.add(image[1]);
    }
    assert.equal(sources.size, targets.length, lesson.slug);
  }
  assert.deepEqual(coverage, { "elementary-1": 30, "hsk-1": 12 });
});

for (const [track, count, sectionId] of [
  ["hsk-2", 12, "pattern"],
  ["hsk-3", 12, "pattern"],
  ["hsk-4", 20, "pattern"],
  ["hsk-5", 36, "grammar"],
  ["hsk-6", 40, "grammar"],
] as const) {
  test(`every ${track} revision book has a distinct captioned illustration`, () => {
    const lessons = allCourseLessons.filter(lesson => lesson.trackId === track);
    assert.equal(lessons.length, count);
    const sources = new Set<string>();
    for (const lesson of lessons) {
      const section = revisionSections(lesson).find(section => section.id === sectionId);
      assert.ok(section, lesson.slug);
      const html = section.blocks.map(block => renderToStaticMarkup(block.content)).join("");
      const images = [...html.matchAll(/<img src="(\/images\/mandario\/[^"]+\.webp)" alt="[^"]+"/g)];
      assert.equal(images.length, 1, lesson.slug);
      const [image] = images;
      assert.ok(existsSync(new URL(`../public${image[1]}`, import.meta.url)), image[1]);
      assert.match(html, /<figcaption[^>]*>.*lang="zh-Hans"[^>]*>[^<]+<\/strong>.*lang="zh-Latn"[^>]*>[^<]+<\/span> · [^<]+<\/li>/);
      sources.add(image[1]);
    }
    assert.equal(sources.size, lessons.length);
  });
}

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
    const vocabulary = section("vocabulary")?.blocks ?? [];
    for (const [index, word] of lesson.words.entries()) {
      const card = vocabulary[index];
      assert.ok(card, `${lesson.slug} is missing a card for ${word.hanzi}`);
      const cardHtml = renderToStaticMarkup(card.content);
      assert.ok(cardHtml.includes(`>${escape(word.hanzi)}</h3>`), `${lesson.slug}: ${word.hanzi}`);
      for (const value of [word.pinyin, word.meaning, word.example?.zh, word.example?.pinyin, word.example?.en]) {
        if (value) assert.ok(cardHtml.includes(escape(value)), `${lesson.slug}: ${word.hanzi} is missing ${value}`);
      }
    }
    assert.equal(section("goals")?.blocks.length, lesson.goals.length);
    assert.equal(sections.at(-1)?.id, "recap");
    const html = sections.flatMap(value => value.blocks.map(block => renderToStaticMarkup(block.content))).join("")
      .replace(/<span data-revision-pinyin=""[^>]*>[^<]*<\/span>/g, "");
    for (const point of lesson.grammar ?? []) {
      for (const value of [point.title, point.formula, point.summary, point.watchOut, ...point.examples.flatMap(example => [example.zh, example.pinyin, example.en])]) if (value) assert.ok(html.includes(escape(value)), `${lesson.slug}: ${value}`);
    }
    for (const phrase of lesson.phrases ?? []) for (const value of [phrase.chinese, phrase.pinyin, phrase.english, phrase.context]) assert.ok(html.includes(escape(value)));
    if (lesson.phonetics) assert.ok(html.includes(escape(lesson.phonetics.tipBody)));
    if (lesson.pattern) assert.ok(html.includes(escape(lesson.pattern.noteBody)));
  }
});

test("HSK 1 vocabulary includes missing lesson terms with the meaning taught there", () => {
  const expected = [
    ["hsk1-around-the-neighborhood", "有", "yǒu", "to have, there is", "这儿有饭馆吗？"],
    ["hsk1-daily-routine", "在", "zài", "marks an action in progress", "你在做什么呢？"],
    ["hsk1-weather-and-seasons", "会", "huì", "used for predictions", "明天会下雨吗？"],
    ["hsk1-completed-days", "了", "le", "mark a completed action", "昨天我去医院了。"],
  ];
  for (const [slug, hanzi, pinyin, meaning, example] of expected) {
    const lesson = allCourseLessons.find(lesson => lesson.slug === slug)!;
    const cards = revisionSections(lesson).find(section => section.id === "vocabulary")!.blocks
      .map(block => renderToStaticMarkup(block.content))
      .filter(html => html.includes(`>${hanzi}</h3>`));
    assert.equal(cards.length, 1, `${slug}: ${hanzi}`);
    for (const value of [pinyin, meaning, example]) assert.ok(cards[0].includes(value), `${slug}: ${value}`);
  }
});

test("HSK 1 revision books annotate key terms without splitting whole words", () => {
  for (const lesson of allCourseLessons) {
    const sections = revisionSections(lesson);
    const html = sections.filter(section => ["goals", "grammar", "pattern", "recap"].includes(section.id))
      .flatMap(section => section.blocks.map(block => renderToStaticMarkup(block.content))).join("");
    assert.equal(html.includes("data-revision-pinyin"), lesson.trackId === "hsk-1", lesson.slug);
    if (lesson.slug === "hsk1-around-the-neighborhood") {
      for (const [hanzi, pinyin] of [["上", "shàng"], ["下", "xià"], ["里", "lǐ"], ["前面", "qiánmian"], ["在", "zài"], ["哪儿", "nǎr"], ["有", "yǒu"], ["桌子上", "zhuōzi shàng"]]) {
        assert.match(html, new RegExp(`${hanzi}<span data-revision-pinyin=""[^>]*> \\(${pinyin}\\)`));
      }
    }
  }
});
