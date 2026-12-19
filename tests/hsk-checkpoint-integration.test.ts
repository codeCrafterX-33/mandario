import { isPublishedCourseAudio } from "./course-audio-assertions";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import esmock from "esmock";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { courseTracks } from "../lib/chinese-course";
import { hskTrackIds } from "../lib/chinese-course-types";
import { getSnapshotQuestions, resolveAttemptQuestions } from "../lib/exam-question-snapshot";
import { learnerExamQuestion, type StoredQuestion } from "../lib/exam-questions";
import { scoreExamAttempt, listeningReadingPracticePoints } from "../lib/exam-scoring";
import { getHskCheckpointCategory, getHskUnitCheckpointForLesson, hskUnitCheckpoints } from "../lib/hsk-unit-checkpoints";
import { previewQuizzes } from "../lib/preview-data";
import { syncUnitCheckpoints } from "../lib/publish-unit-checkpoints";

Object.assign(globalThis, { React });
const slug = "hsk-6-unit-10-checkpoint";
const routeParams = (slug: string) => ({ params: Promise.resolve({ slug }) });
const mobileApi = {
  requireMobileUserId: async () => "fixture",
  mobileJson: (payload: unknown) => Response.json(payload),
  mobileErrorResponse: (error: unknown) => { throw error; },
};
const dbMock = (prismadb: unknown, configured = true) => ({
  [resolve("lib/prismadb.ts")]: { prismadb },
  [resolve("lib/env-flags.ts")]: { isDatabaseConfigured: () => configured },
});

test("every real HSK unit has one checkpoint, linked only from its last lesson", () => {
  assert.equal(hskUnitCheckpoints.length, 33);
  assert.equal(new Set(hskUnitCheckpoints.map(cp => cp.slug)).size, 33);
  for (const track of hskTrackIds) {
    const { lessons, units } = courseTracks[track];
    const byEnd = new Map(units.map(u => [u.lessons.at(-1)!.number, u.number]));
    for (const lesson of lessons) {
      const cp = getHskUnitCheckpointForLesson(track, lesson.number);
      const unit = byEnd.get(lesson.number);
      if (!unit) { assert.equal(cp, null, lesson.slug); continue; }
      assert.equal(cp?.slug, `${track}-unit-${unit}-checkpoint`);
      assert.equal(cp.unitNumber, unit);
      assert.equal(getHskCheckpointCategory(cp.hskLevel).slug, cp.categorySlug);
      assert.equal(cp.price, 0);
      assert.equal(cp.allowPinyinToggle, true);
      assert.equal(cp.duration, 5);
      assert.equal(cp.questions.length, 12);
    }
    assert.equal(getHskUnitCheckpointForLesson(track, lessons.length + 4), null);
  }
  assert.equal(getHskUnitCheckpointForLesson("elementary-1", 20), null);
});

test("only released advanced booklets have DB-backed lesson CTAs; previews stay static", async () => {
  let count: number | undefined;
  const queries: object[] = [];
  const db = { exam: { findUnique: async ({ where }: { where: object }) => {
    queries.push(where);
    if (count === -1) throw new Error("offline");
    return count == null ? null : { questionCount: 12, _count: { questions: count } };
  } } };
  const load = async (configured: boolean) => (await esmock.strict(
    resolve("lib/published-unit-checkpoint.ts"), dbMock(db, configured),
  )).publishedUnitCheckpoint;
  const link = await load(true);
  assert.deepEqual(await link("hsk-3", 12), { slug: "hsk-3-unit-3-checkpoint", unitNumber: 3 });
  assert.equal(await link("hsk-6", 39), null);
  assert.deepEqual(await (await load(false))("hsk-6", 40), { slug, unitNumber: 10 });
  assert.equal(queries.length, 0);
  assert.equal(await link("hsk-6", 40), null);
  count = 11;
  assert.equal(await link("hsk-6", 40), null);
  count = -1;
  assert.equal(await link("hsk-6", 40), null);
  count = 12;
  assert.deepEqual(await link("hsk-6", 40), { slug, unitNumber: 10 });
  assert.deepEqual(queries[0], { slug, hskLevel: 6, examType: "READING_QUIZ" });
});

test("the final web and mobile lessons offer the same released Unit 10 target", async () => {
  const lesson = courseTracks["hsk-6"].lessons.at(-1)!;
  const shared = {
    [resolve("lib/published-course-reader.ts")]: { getPublishedLessonAndNext: async () => ({ lesson }) },
    [resolve("lib/published-character-lab.ts")]: { characterLabLessonIds: () => [] },
    [resolve("lib/published-unit-checkpoint.ts")]: await esmock.strict(resolve("lib/published-unit-checkpoint.ts"),
      dbMock({ exam: { findUnique: async () => ({ questionCount: 12, _count: { questions: 12 } }) } })),
  };
  const { default: page } = await esmock.strict(resolve("app/learn/[slug]/page.tsx"), {
    ...shared,
    "@clerk/nextjs/server": { auth: async () => ({ userId: "fixture" }) },
    [resolve("lib/env-flags.ts")]: { isClerkConfigured: () => true },
    [resolve("components/learn/LessonStudio.tsx")]: { LessonStudio: () => null },
    [resolve("components/learn/learn.css")]: {},
  });
  const mobile = await esmock.strict(resolve("app/api/mobile/courses/[slug]/route.ts"), {
    ...shared,
    [resolve("lib/prismadb.ts")]: { prismadb: {
      courseLessonProgress: { findUnique: async () => null }, savedCourseWord: { findMany: async () => [] },
    } },
    [resolve("lib/mobile-api.ts")]: mobileApi,
  });
  const webLink = (await page(routeParams(lesson.slug))).props.children.props.unitCheckpoint;
  const api = await (await mobile.GET(null, routeParams(lesson.slug))).json();
  assert.deepEqual(webLink, { slug, unitNumber: 10 });
  assert.deepEqual(api.unitCheckpoint, webLink);
});

test("DB-backed web and mobile catalogs order units numerically, preserve drills and link to the reviewed unit", async () => {
  const quizzes = [...previewQuizzes].sort((a, b) => a.title.localeCompare(b.title));
  const mocks = dbMock({ exam: { findMany: async () => quizzes } });
  const { QuizzesDesk } = await esmock.strict(resolve("components/quizzes/QuizzesDesk.tsx"), {
    [resolve("components/quizzes/quizzes-desk.css")]: {},
    "next/image": { default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement("img", props) },
  });
  const { default: page } = await esmock.strict(resolve("app/quizzes/page.tsx"), {
    ...mocks, [resolve("components/quizzes/QuizzesDesk.tsx")]: { QuizzesDesk },
  });
  const mobile = await esmock.strict(resolve("app/api/mobile/quizzes/route.ts"), {
    ...mocks, [resolve("lib/mobile-api.ts")]: mobileApi,
  });
  const element = await page({ searchParams: Promise.resolve({ level: "6" }) });
  const catalog = await element.props.catalog;
  const html = renderToStaticMarkup(React.cloneElement(element, { catalog }));
  const api = await (await mobile.GET()).json();
  assert.equal(api.previewMode, false);
  assert.deepEqual(api.checkpoints, catalog.checkpoints);
  assert.deepEqual(api.skillDrills, catalog.skillDrills);
  assert.deepEqual(api.elementaryCheckpoints, catalog.elementaryCheckpoints);
  assert.deepEqual(api.skillDrills.map((d: { slug: string }) => d.slug), ["hsk-1-listening-drill", "hsk-2-reading-grammar-quiz"]);
  assert.deepEqual(api.checkpoints.map((cp: { slug: string }) => cp.slug), hskUnitCheckpoints.map(cp => cp.slug));
  assert.deepEqual([...html.matchAll(/HSK 6 · Unit (\d+)/g)].map(match => Number(match[1])), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.match(html, /六级/);
  assert.match(html, /aria-label="HSK 6, 10 checkpoints" aria-selected="true"/);
  assert.match(html, /Comprehension &amp; summary/);
  assert.match(html, /Lessons 37–40/);
  assert.ok(html.includes('href="#skill-drills"'));
  for (const drill of api.skillDrills) assert.ok(html.includes(`href="/exam/${drill.slug}"`));
  assert.ok(html.includes(`href="/exam/${slug}"`));
  assert.ok(html.includes('href="/learn?track=hsk-6&amp;unit=10#syllabus"'));
  assert.doesNotMatch(JSON.stringify(api), /"questions"|sourceLessonSlug|audioText|correctAnswer|explanation/);
});

test("an isolated web checkpoint preview has metadata, a review link and no live start", async () => {
  const { default: page } = await esmock.strict(resolve("app/exam/[slug]/page.tsx"), {
    ...dbMock({}, false),
    "@clerk/nextjs/server": { auth: async () => assert.fail("no user lookup in preview") },
    [resolve("lib/course-membership.ts")]: { canAccessLearningLibrary: async () => assert.fail("no user lookup") },
    [resolve("components/exam/ExamPaintedBackground.tsx")]: { ExamPaintedBackground: () => null },
    [resolve("components/exam/GlowingExamCard.tsx")]: { GlowingExamCard: ({ children }: React.PropsWithChildren) => children },
  });
  const html = renderToStaticMarkup(await page(routeParams(slug)));
  assert.match(html, /5 minutes/);
  assert.match(html, /12 questions/);
  assert.ok(html.includes('href="/learn?track=hsk-6&amp;unit=10#syllabus"'));
  assert.doesNotMatch(html, /\/start|\/attempt|correctAnswer|explanation/);
});

type MockExam = { id: string; slug: string; duration: number; questions: StoredQuestion[] };
test("insert-only publishing and a simulated start preserve all 24 assessments, playable audio and scoring", async () => {
  const exams = new Map<string, MockExam>();
  const db = {
    exam: {
      findUnique: async ({ where }: { where: { slug: string } }) => exams.get(where.slug),
      create: async ({ data }: { data: Omit<MockExam, "id" | "questions"> & { questions: { create: StoredQuestion[] } } }) => {
        assert.ok(!exams.has(data.slug));
        const exam = { ...data, id: data.slug, questions: data.questions.create };
        exams.set(data.slug, exam);
        return { id: exam.id };
      },
    },
  };
  const snapshots: unknown[] = [];
  const start = await esmock.strict(resolve("app/api/mobile/exams/[slug]/start/route.ts"), {
    [resolve("lib/prismadb.ts")]: { prismadb: {
      ...db, examAttempt: {
        findFirst: async () => null,
        create: async ({ data }: { data: { durationSeconds: number; questionSnapshot: unknown } }) => {
          assert.equal(data.durationSeconds, 300);
          snapshots.push(data.questionSnapshot);
          return { id: "simulated" };
        },
      },
    } },
    [resolve("lib/mobile-api.ts")]: mobileApi,
    [resolve("lib/exam-finalization.ts")]: { finalizeExpiredAttempt: () => assert.fail("no real attempts") },
  });
  for (const track of ["hsk-4", "hsk-5", "hsk-6"] as const) {
    const store = db as unknown as Parameters<typeof syncUnitCheckpoints>[0];
    assert.equal(await syncUnitCheckpoints(store, track, "insert-missing"), courseTracks[track].units.length);
    assert.equal(await syncUnitCheckpoints(store, track, "insert-missing"), 0);
  }
  assert.equal(exams.size, 24);
  for (const slug of exams.keys()) {
    const cp = hskUnitCheckpoints.find(cp => cp.slug === slug)!;
    const audio = JSON.parse(readFileSync(`content/course/hsk-${cp.hskLevel}/audio-manifest.json`, "utf8"));
    const response = await start.POST(new Request("https://test.invalid", { method: "POST" }), routeParams(slug));
    assert.deepEqual(await response.json(), { slug, attemptId: "simulated", resumed: false });
    const snapshot = snapshots.at(-1);
    assert.equal(getSnapshotQuestions(snapshot)?.length, 12, slug);
    const questions = resolveAttemptQuestions(snapshot, []);
    assert.doesNotMatch(JSON.stringify(questions.map(learnerExamQuestion)), /sourceLessonSlug|audioText|correctAnswer|explanation|englishTranslation/);
    for (const [index, question] of questions.entries()) {
      const source = cp.questions[index];
      assert.equal(question.databaseId, `${slug}:q${String(index + 1).padStart(2, "0")}`);
      assert.equal(question.options.length, 4);
      assert.equal(question.options[question.correctAnswer], [source.optionA, source.optionB, source.optionC, source.optionD]["ABCD".indexOf(source.correctAnswer)]);
      if (source.optionPinyin) assert.deepEqual(question.presentation?.optionPinyin, source.optionPinyin);
      if (source.section === "LISTENING") {
        assert.equal(question.audioUrl, audio[`female:${source.audioText}`]);
        assert.ok(isPublishedCourseAudio(question.audioUrl, `hsk-${cp.hskLevel}`));
      } else assert.equal(question.audioUrl, null);
    }
    const score = scoreExamAttempt(questions, Object.fromEntries(questions.map(q => [q.id, q.correctAnswer])));
    assert.equal(score.percentage, 100, slug);
    assert.equal(score.sections.length, 4, slug);
    assert.ok(score.sections.every(s => s.total >= 2), slug);
    assert.equal(listeningReadingPracticePoints(slug, score), null, "quiz scores are not two-section mock scores");
  }
  assert.equal(snapshots.length, 24);
});
