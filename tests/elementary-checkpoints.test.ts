import { isPublishedCourseAudio } from "./course-audio-assertions";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { test } from "node:test";
import esmock from "esmock";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import audio from "../content/course/elementary-1/audio-manifest.json";
import { courseTracks } from "../lib/chinese-course";
import { resolveAttemptQuestions } from "../lib/exam-question-snapshot";
import { learnerExamQuestion, type StoredQuestion } from "../lib/exam-questions";
import { listeningReadingPracticePoints, scoreExamAttempt } from "../lib/exam-scoring";
import { previewCategories, previewQuizzes } from "../lib/preview-data";
import { syncUnitCheckpoints } from "../lib/publish-unit-checkpoints";
import { quizCatalog } from "../lib/quiz-catalog";
import {
  checkpointCategory, checkpointReviewHref, checkpointTrack, elementaryUnitCheckpoints,
  findUnitCheckpointBySlug, getUnitCheckpointForLesson,
} from "../lib/unit-checkpoints";

Object.assign(globalThis, { React });
const track = "elementary-1";
const category = "elementary-comprehensive-i";
const { lessons, units } = courseTracks[track];
const route = (slug: string) => ({ params: Promise.resolve({ slug }) });
const db = (prismadb: unknown, enabled = true) => ({
  [resolve("lib/prismadb.ts")]: { prismadb },
  [resolve("lib/env-flags.ts")]: { isDatabaseConfigured: () => enabled },
});
const mobile = {
  [resolve("lib/mobile-api.ts")]: {
    getOptionalMobileUserId: async () => null,
    requireMobileUserId: async () => "fixture",
    mobileJson: (payload: unknown) => Response.json(payload),
    mobileErrorResponse: (error: unknown) => { throw error; },
  },
};
const secrets = /sourceLessonSlug|audioText|correctAnswer|explanation|englishTranslation/;
const keys = ["optionA", "optionB", "optionC", "optionD"] as const;

test("all 30 Elementary lessons have distinct checkpoint practice with exact course audio", () => {
  assert.equal(lessons.length, 30);
  assert.equal(elementaryUnitCheckpoints.length, 6);
  const seen = new Set<string>();
  const recordings = new Set<string>();
  for (const unit of units) {
    const cp = elementaryUnitCheckpoints[unit.number - 1];
    assert.equal(cp.slug, `elementary-1-unit-${unit.number}-checkpoint`);
    assert.equal(findUnitCheckpointBySlug(cp.slug), cp);
    assert.equal(cp.unitNumber, unit.number);
    assert.equal(cp.endLessonNumber, unit.lessons.at(-1)!.number);
    assert.equal(cp.lessonRange, `Lessons ${unit.lessons[0].number}–${cp.endLessonNumber}`);
    assert.equal(cp.hskLevel, null);
    assert.equal(checkpointCategory(cp).slug, category);
    assert.equal(checkpointTrack(cp), track);
    assert.equal(cp.questions.length, 12);
    assert.deepEqual([...new Set(cp.questions.map(q => q.sourceLessonSlug))].sort(), unit.lessons.map(l => l.slug).sort());
    for (const skill of ["LISTENING", "READING", "VOCABULARY", "GRAMMAR"]) {
      assert.equal(cp.questions.filter(q => q.section === skill).length, 3);
    }
    for (const item of cp.questions) {
      const source = lessons.find(l => l.slug === item.sourceLessonSlug);
      assert.ok(source && source.unitNumber === cp.unitNumber);
      const choices = keys.map(key => item[key].normalize("NFKC").trim());
      assert.ok(choices.every(Boolean));
      assert.equal(new Set(choices).size, 4);
      assert.match(item.correctAnswer, /^[A-D]$/);
      assert.ok(item.pinyin.trim() && item.englishTranslation.trim() && item.explanation.trim());
      assert.equal(item.optionPinyin?.length, 4);
      const identity = JSON.stringify([item.questionText, item.audioText, choices.sort()]);
      assert.ok(!seen.has(identity));
      seen.add(identity);
      if (item.section === "LISTENING") {
        assert.ok(item.audioText && item.audioUrl);
        assert.ok(source.texts?.some(text => text.lines.some(line => line.chinese === item.audioText)), item.sourceLessonSlug);
        assert.equal(item.audioUrl, audio[`female:${item.audioText}` as keyof typeof audio]);
        assert.ok(isPublishedCourseAudio(item.audioUrl));
        recordings.add(item.audioUrl);
      } else assert.equal(item.audioUrl, null);
    }
  }
  assert.equal(seen.size, 72);
  assert.equal(recordings.size, 18);
});

test("only final lessons link to complete, published Elementary quizzes; offline needs no DB", async () => {
  const queries: unknown[] = [];
  let count: number | null = null;
  const source = { exam: { findUnique: async ({ where }: { where: unknown }) => {
    queries.push(where);
    return count === null ? null : { questionCount: 12, _count: { questions: count } };
  } } };
  const load = async (enabled: boolean) => (await esmock.strict(
    resolve("lib/published-unit-checkpoint.ts"), db(source, enabled),
  )).publishedUnitCheckpoint;
  const offline = await load(false);
  const online = await load(true);
  for (const { number } of lessons) {
    const expected = number % 5 ? null : { slug: `elementary-1-unit-${number / 5}-checkpoint`, unitNumber: number / 5 };
    assert.equal(getUnitCheckpointForLesson(track, number)?.slug, expected?.slug);
    assert.deepEqual(await offline(track, number), expected);
    assert.equal(await online(track, number), null);
  }
  assert.equal(queries.length, 6);
  const cp = elementaryUnitCheckpoints[5];
  assert.deepEqual(queries.at(-1), { slug: cp.slug, hskLevel: null, examType: "READING_QUIZ", category: { slug: category } });
  count = 11;
  assert.equal(await online(track, 30), null);
  count = 12;
  assert.deepEqual(await online(track, 30), { slug: cp.slug, unitNumber: 6 });
});

test("only the six Elementary summaries go into the new catalog field", async () => {
  const catalog = quizCatalog(previewQuizzes);
  assert.equal(catalog.checkpoints.length, 33);
  assert.deepEqual(catalog.elementaryCheckpoints.map(c => c.slug), elementaryUnitCheckpoints.map(c => c.slug));
  assert.ok(catalog.elementaryCheckpoints.every(c => c.trackId === track && !("hskLevel" in c)));
  assert.deepEqual(catalog.skillDrills.map(d => d.slug), ["hsk-1-listening-drill", "hsk-2-reading-grammar-quiz"]);
  assert.doesNotMatch(JSON.stringify(catalog), secrets);
  for (const enabled of [false, true]) {
    const api = await esmock.strict(resolve("app/api/mobile/quizzes/route.ts"), {
      ...db({ exam: { findMany: async () => [...previewQuizzes].sort((a, b) => b.slug.localeCompare(a.slug)) } }, enabled),
      ...mobile,
    });
    const result = await (await api.GET()).json();
    assert.deepEqual(result.elementaryCheckpoints, catalog.elementaryCheckpoints);
    assert.deepEqual(result.checkpoints, catalog.checkpoints);
    assert.equal(result.skillDrills.length, 2);
    assert.doesNotMatch(JSON.stringify(result), /"questions"/);
  }
});

test("Elementary review opens five lessons without changing normal three-phase navigation", async () => {
  const { CourseRoadmap } = await esmock.strict(resolve("components/learn/CourseRoadmap.tsx"), {
    [resolve("components/learn/SavedWordsDeck.tsx")]: { SavedWordsDeck: () => null },
  });
  const render = (initialUnit?: number) => renderToStaticMarkup(React.createElement(CourseRoadmap, {
    lessons, units, initialUnit, trackId: track, accountUserId: null, resume: null, initialProgress: {},
  }));
  assert.match(render(), /Phase 1 · L1–10/);
  for (const unit of units) {
    const html = render(unit.number);
    assert.ok(html.includes('href="/quizzes?track=elementary-1"'));
    assert.deepEqual([...html.matchAll(/href="\/learn\/([^"?]+)"/g)].map(match => match[1]).filter(slug => lessons.some(l => l.slug === slug)),
      unit.lessons.map(l => l.slug));
  }
});

test("Elementary web and mobile previews use course names and exact review links, never real attempts", async () => {
  const offline = db({}, false);
  const { default: page } = await esmock.strict(resolve("app/exam/[slug]/page.tsx"), {
    ...offline,
    "@clerk/nextjs/server": { auth: async () => assert.fail("no account lookup") },
    [resolve("lib/course-membership.ts")]: { canAccessLearningLibrary: async () => assert.fail("no account lookup") },
    [resolve("components/exam/ExamPaintedBackground.tsx")]: { ExamPaintedBackground: () => null },
    [resolve("components/exam/GlowingExamCard.tsx")]: { GlowingExamCard: ({ children }: React.PropsWithChildren) => children },
  });
  const api = await esmock.strict(resolve("app/api/mobile/exams/[slug]/route.ts"), { ...offline, ...mobile });
  const hsk = renderToStaticMarkup(await page(route("hsk-6-unit-10-checkpoint")));
  assert.ok(hsk.includes('href="/quizzes?track=hsk"'));
  assert.ok(hsk.includes('href="/learn?track=hsk-6&amp;unit=10#syllabus"'));
  for (const cp of elementaryUnitCheckpoints) {
    const html = renderToStaticMarkup(await page(route(cp.slug)));
    assert.ok(html.includes('href="/quizzes?track=elementary-1"'));
    assert.ok(html.includes(checkpointReviewHref(cp).replace("&", "&amp;")));
    assert.doesNotMatch(html, /HSK|\/start|\/attempt|correctAnswer|explanation/);
    const result = await (await api.GET(null, route(cp.slug))).json();
    assert.equal(result.exam.category.slug, category);
    assert.equal(result.exam.hskLevel, null);
    assert.equal(result.exam.questionCount, 12);
    assert.equal(result.activeAttempt, null);
    assert.equal(result.previewMode, true);
    assert.doesNotMatch(JSON.stringify(result), secrets);
  }
});

test("the new category stays out of HSK catalogs without removing either skill drill", async () => {
  let queries = 0;
  const mocks = db({ examCategory: { findMany: async ({ where }: { where: unknown }) => {
    assert.deepEqual(where, { slug: { not: category } });
    queries++;
    return previewCategories;
  } } });
  const { default: page } = await esmock.strict(resolve("app/hsk-exams/page.tsx"), {
    ...mocks, [resolve("components/hsk/HskNovuExperience.tsx")]: { HskNovuExperience: () => null },
  });
  const api = await esmock.strict(resolve("app/api/mobile/exams/route.ts"), { ...mocks, ...mobile });
  const web = (await page({ searchParams: Promise.resolve({}) })).props;
  const app = await (await api.GET()).json();
  for (const data of [web, app]) {
    assert.doesNotMatch(JSON.stringify(data), /elementary-1|elementary-comprehensive/);
    for (const drill of quizCatalog(previewQuizzes).skillDrills) assert.ok(JSON.stringify(data).includes(drill.slug));
  }
  assert.equal(queries, 2);
});

type ExamRow = {
  id: string; slug: string; duration: number; questions: StoredQuestion[];
  hskLevel: number | null; examType: string; category: { connectOrCreate: { create: { slug: string; hskLevel: number | null } } };
};
test("mocked publishing, start and grade use the normal 300-second quiz path, not mock-exam scores", async () => {
  const rows = new Map<string, ExamRow>();
  const exam = {
    findUnique: async ({ where }: { where: { slug: string } }) => rows.get(where.slug),
    create: async ({ data }: { data: Omit<ExamRow, "id" | "questions"> & { questions: { create: StoredQuestion[] } } }) => {
      assert.equal(data.hskLevel, null);
      assert.equal(data.category.connectOrCreate.create.slug, category);
      assert.equal(data.category.connectOrCreate.create.hskLevel, null);
      assert.equal(data.examType, "READING_QUIZ");
      assert.ok(!rows.has(data.slug));
      assert.doesNotMatch(JSON.stringify(data.questions.create), /sourceLessonSlug|audioText/);
      rows.set(data.slug, { ...data, id: data.slug, questions: data.questions.create });
      return { id: data.slug };
    },
  };
  const store = { exam } as unknown as Parameters<typeof syncUnitCheckpoints>[0];
  assert.equal(await syncUnitCheckpoints(store, track, "insert-missing"), 6);
  assert.equal(await syncUnitCheckpoints(store, track, "insert-missing"), 0);
  assert.deepEqual([...rows.keys()], elementaryUnitCheckpoints.map(cp => cp.slug));
  const snapshots = new Map<string, unknown>();
  const start = await esmock.strict(resolve("app/api/mobile/exams/[slug]/start/route.ts"), {
    ...mobile,
    [resolve("lib/prismadb.ts")]: { prismadb: { exam, examAttempt: {
      findFirst: async () => null,
      create: async ({ data }: { data: { durationSeconds: number; questionSnapshot: unknown; examId: string } }) => {
        assert.equal(data.durationSeconds, 300);
        snapshots.set(data.examId, data.questionSnapshot);
        return { id: "simulated" };
      },
    } } },
    [resolve("lib/exam-finalization.ts")]: { finalizeExpiredAttempt: () => assert.fail("no real attempts") },
  });
  for (const cp of elementaryUnitCheckpoints) {
    const response = await start.POST(new Request("https://test.invalid", { method: "POST" }), route(cp.slug));
    assert.deepEqual(await response.json(), { slug: cp.slug, attemptId: "simulated", resumed: false });
    const questions = resolveAttemptQuestions(snapshots.get(cp.slug), []);
    assert.equal(questions.length, 12);
    assert.doesNotMatch(JSON.stringify(questions.map(learnerExamQuestion)), secrets);
    questions.forEach((question, index) => {
      const source = cp.questions[index];
      assert.equal(question.options[question.correctAnswer], source[keys["ABCD".indexOf(source.correctAnswer)]]);
      assert.deepEqual(question.presentation?.optionPinyin, source.optionPinyin);
      assert.equal(question.audioUrl, source.audioUrl);
    });
    const score = scoreExamAttempt(questions, Object.fromEntries(questions.map(q => [q.id, q.correctAnswer])));
    assert.equal(score.percentage, 100);
    assert.equal(score.sections.length, 4);
    assert.equal(scoreExamAttempt(questions, {}).unansweredCount, 12);
    assert.equal(listeningReadingPracticePoints(cp.slug, score), null);
  }
});

test("final lessons hand web and native the same minimal checkpoint target", async () => {
  const shared = {
    [resolve("lib/published-course-reader.ts")]: {
      getPublishedLessonAndNext: async (slug: string) => ({ lesson: lessons.find(lesson => lesson.slug === slug) }),
    },
    [resolve("lib/published-character-lab.ts")]: { characterLabLessonIds: () => [] },
    [resolve("lib/published-unit-checkpoint.ts")]: await esmock.strict(resolve("lib/published-unit-checkpoint.ts"),
      db({ exam: { findUnique: async () => ({ questionCount: 12, _count: { questions: 12 } }) } })),
  };
  const { default: page } = await esmock.strict(resolve("app/learn/[slug]/page.tsx"), {
    ...shared,
    "@clerk/nextjs/server": { auth: async () => ({ userId: "fixture" }) },
    [resolve("lib/env-flags.ts")]: { isClerkConfigured: () => true },
    [resolve("components/learn/LessonStudio.tsx")]: { LessonStudio: () => null },
    [resolve("components/learn/learn.css")]: {},
  });
  const api = await esmock.strict(resolve("app/api/mobile/courses/[slug]/route.ts"), {
    ...shared, ...mobile,
    [resolve("lib/prismadb.ts")]: { prismadb: {
      courseLessonProgress: { findUnique: async () => null }, savedCourseWord: { findMany: async () => [] },
    } },
  });
  for (const { slug, unitNumber, endLessonNumber } of elementaryUnitCheckpoints) {
    const lesson = lessons.find(lesson => lesson.number === endLessonNumber)!;
    const webLink = (await page(route(lesson.slug))).props.children.props.unitCheckpoint;
    const lessonDto = await (await api.GET(null, route(lesson.slug))).json();
    assert.deepEqual(webLink, { slug, unitNumber });
    assert.deepEqual(lessonDto.unitCheckpoint, webLink);
  }
});

test("an owned fixture result offers its original Elementary course and unit, never HSK readiness", async () => {
  const cp = elementaryUnitCheckpoints[5];
  const { default: page } = await esmock.strict(resolve("app/results/[attemptId]/page.tsx"), {
    "@clerk/nextjs/server": { auth: async () => ({ userId: "fixture" }) },
    [resolve("components/results/results-page.css")]: {},
    [resolve("components/results/ResultsSummary.tsx")]: { ResultsSummary: () => null },
    [resolve("components/results/ReviewPanel.tsx")]: { ReviewPanel: () => null },
    [resolve("lib/course-membership.ts")]: { canAccessLearningLibrary: async () => true },
    [resolve("lib/prismadb.ts")]: { prismadb: { examAttempt: {
      findFirst: async () => ({
        id: "fixture", exam: { ...cp, questions: cp.questions.map((q, i) => ({ ...q, id: `q${i}`, optionE: "" })) },
        status: "SUBMITTED", answers: {}, score: 0, questionPractice: [], reviewQuestionIds: [],
      }),
    } } },
  });
  const html = renderToStaticMarkup(await page({
    params: Promise.resolve({ attemptId: "fixture" }), searchParams: Promise.resolve({}),
  }));
  assert.ok(html.includes('href="/quizzes?track=elementary-1"'));
  assert.ok(html.includes('href="/learn?track=elementary-1&amp;unit=6#syllabus"'));
  assert.doesNotMatch(html, /HSK Exams|HSK readiness|hsk-readiness/);
});
