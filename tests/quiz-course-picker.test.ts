import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import esmock from "esmock";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { previewQuizzes } from "../lib/preview-data";

Object.assign(globalThis, { React });
const desk = resolve("components/quizzes/QuizzesDesk.tsx");

async function loadPage(findMany: () => Promise<typeof previewQuizzes>, configured = true) {
  const { QuizzesDesk } = await esmock.strict(desk, {
    [resolve("components/quizzes/quizzes-desk.css")]: {},
    "next/image": {
      default: ({ src, alt }: { src: string; alt: string }) => React.createElement("img", { src, alt }),
    },
  });
  const { default: page } = await esmock.strict(resolve("app/quizzes/page.tsx"), {
    [desk]: { QuizzesDesk },
    [resolve("lib/env-flags.ts")]: { isDatabaseConfigured: () => configured },
    [resolve("lib/prismadb.ts")]: { prismadb: { exam: { findMany } } },
  });
  return page;
}

async function renderCatalog(rows = previewQuizzes) {
  const page = await loadPage(async () => rows);
  return async (params: { level?: string; track?: string } = {}) => {
    const element = await page({ searchParams: Promise.resolve(params) });
    const props = { ...element.props, catalog: await element.props.catalog };
    assert.doesNotMatch(JSON.stringify(props), /audioText|sourceLessonSlug|correctAnswer|explanation/);
    return renderToStaticMarkup(React.cloneElement(element, props));
  };
}

test("pending data leaves course artwork and navigation usable and never exposes fake actions", async () => {
  const page = await loadPage(() => new Promise(() => {}));
  const render = async (params: { track?: string; level?: string }) =>
    renderToStaticMarkup(await page({ searchParams: Promise.resolve(params) }));
  const picker = await render({});
  assert.equal(picker.match(/data-skeleton="quiz-counts"/g)?.length, 2);
  assert.equal(picker.match(/<img /g)?.length, 2);
  assert.equal(picker.match(/Open workbook/g)?.length, 2);
  assert.equal(picker.match(/role="status"/g)?.length, 1);
  assert.doesNotMatch(picker, /Lesson review only|checkpoints|Start quiz/);
  for (const params of [{ track: "hsk" }, { level: "5" }, { track: "elementary-1", level: "3" }]) {
    const html = await render(params);
    const elementary = params.track === "elementary-1";
    assert.ok(html.includes(`data-skeleton="quiz-${elementary ? "elementary" : "hsk"}"`));
    assert.ok(html.includes(`href="/learn?track=${elementary ? "elementary-1" : "hsk"}"`));
    assert.ok(html.includes('href="/quizzes"'));
    assert.equal(html.match(/<a /g)?.length, 2);
    assert.equal(html.match(/role="status"/g)?.length, 1);
    if (params.level === "5") assert.match(html, /Loading HSK 5 checkpoints/);
    assert.doesNotMatch(html, /<button|<summary|tabindex|\/exam\/|Start quiz|unavailable|available yet/i);
  }
});

test("the no-database preview renders immediately without any loading state", async () => {
  const page = await loadPage(async () => assert.fail("unexpected database access"), false);
  for (const params of [{}, { track: "elementary-1" }, { level: "6" }]) {
    const html = renderToStaticMarkup(await page({ searchParams: Promise.resolve(params) }));
    assert.doesNotMatch(html, /data-skeleton|role="status"/);
    assert.equal(html.match(/Start quiz for/g)?.length ?? 0, params.track ? 6 : params.level ? 10 : 0);
  }
});

test("the quiz landing page offers only two workbooks; old HSK links keep their filters and drills", async () => {
  const render = await renderCatalog();
  const landing = await render();
  assert.deepEqual([...landing.matchAll(/<a [^>]*href="([^"]*)"/g)].map(match => match[1]), [
    "/quizzes?track=hsk", "/quizzes?track=elementary-1",
  ]);
  assert.match(landing, /Mandario HSK/);
  assert.match(landing, /Elementary Comprehensive I/);
  assert.match(landing, /33 checkpoints/);
  assert.match(landing, /6 checkpoints/);
  assert.doesNotMatch(landing, /Start quiz|Review lessons/);
  assert.equal(await render({ level: "9" }), landing);
  assert.equal(await render({ track: "unknown" }), landing);

  const hsk = await render({ track: "hsk" });
  assert.equal(hsk.match(/Start quiz for HSK/g)?.length, 33);
  assert.equal(hsk.match(/Start drill:/g)?.length, 2);
  assert.doesNotMatch(hsk, /elementary-1/);
  for (const [index, count] of [3, 3, 3, 5, 9, 10].entries()) {
    const level = String(index + 1);
    const filtered = await render({ level });
    assert.equal(filtered.match(/Start quiz for HSK/g)?.length, count);
    assert.ok(filtered.includes(`aria-label="HSK ${level}, ${count} checkpoints" aria-selected="true"`));
    assert.equal(filtered.match(/Start drill:/g)?.length, 2);
  }
});

test("the Elementary workbook pairs six illustrated units with the right reviews and quizzes", async () => {
  const render = await renderCatalog();
  const elementary = await render({ track: "elementary-1", level: "3" });
  assert.ok(elementary.includes('href="/quizzes"'));
  assert.doesNotMatch(elementary, /Start drill:|Filter checkpoints by HSK level|\/exam\/hsk-/);
  const plates = [...elementary.matchAll(/<img src="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(plates).size, 6);
  for (const src of plates) assert.ok(existsSync(resolve("public" + src)), src);
  for (let unit = 1; unit <= 6; unit++) {
    assert.ok(elementary.includes(`href="/learn?track=elementary-1&amp;unit=${unit}#syllabus"`));
    assert.ok(elementary.includes(`href="/exam/elementary-1-unit-${unit}-checkpoint"`));
    assert.ok(elementary.includes(`Lessons ${unit * 5 - 4}–${unit * 5}`));
  }
});

test("unpublished Elementary units retain lesson review without suggesting a quiz can start", async () => {
  const track = "elementary-1";
  const hskOnly = previewQuizzes.filter(quiz => !quiz.slug.startsWith(track));
  const render = await renderCatalog(hskOnly);
  assert.match(await render(), /Lesson review only/);
  const empty = await render({ track });
  assert.equal(empty.match(/Review lessons for/g)?.length, 6);
  assert.match(empty, /Quizzes aren’t available yet/);
  assert.doesNotMatch(empty, /Start quiz|\/exam\//);

  const one = await renderCatalog(previewQuizzes.filter(quiz =>
    !quiz.slug.startsWith(track) || quiz.slug === "elementary-1-unit-4-checkpoint"));
  assert.match(await one(), /1 checkpoint(?!s)/);
  const partial = await one({ track });
  assert.equal(partial.match(/Review lessons for/g)?.length, 6);
  assert.equal(partial.match(/Quiz unavailable/g)?.length, 5);
  assert.equal(partial.match(/Start quiz for/g)?.length, 1);
  assert.ok(partial.includes('href="/exam/elementary-1-unit-4-checkpoint"'));
});
