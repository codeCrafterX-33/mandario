import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import esmock from "esmock";
import { allCourseLessons, courseTrackList, courseTracks } from "../lib/chinese-course";
import { findCourseResume } from "../lib/course-resume";
import { summarizeCourseLearningProgress } from "../lib/learning-progress-summary";

const file = (name: string) => path.resolve(process.cwd(), name);
async function loadRoute(name: string, db: unknown, dependency: string) {
  const mocks = {
    "server-only": {},
    [file("lib/env-flags.ts")]: { isClerkConfigured: () => true, isDatabaseConfigured: () => true },
    [file("lib/clerk-user-sync.ts")]: { syncCurrentClerkUser: async () => "learner" },
    [file("lib/course-membership.ts")]: { canAccessLearningLibrary: async () => true },
    [file("lib/prismadb.ts")]: { prismadb: db },
  };
  const api = file("lib/mobile-api.ts");
  const service = file(`lib/${dependency}.ts`);
  return esmock.strict(file(`app/api/mobile/${name}/route.ts`), {
    ...mocks, [api]: await esmock.strict(api, mocks), [service]: await esmock.strict(service, mocks),
  });
}

test("bootstrap uses web completion counts and resumes the right track and activity after a visit or completion", async () => {
  const first = courseTracks["hsk-2"].lessons[0];
  const rows = [
    { lessonSlug: first.slug, completedSteps: [first.steps[0].id], updatedAt: new Date("2026-03-01") },
    { lessonSlug: "retired-lesson", completedSteps: ["obsolete"], updatedAt: new Date("2026-03-04") },
    { lessonSlug: courseTracks["hsk-1"].lessons[0].slug, completedSteps: [], updatedAt: new Date("2026-03-02") },
  ];
  let due = false;
  const route = await loadRoute("bootstrap", {
    user: { findUnique: async () => ({ id: "learner" }) },
    learningGoal: { findUnique: async () => null },
    examAttempt: { findMany: async ({ where }: { where: { userId: string } }) => {
      assert.equal(where.userId, "learner");
      const exam = { slug: "mock", title: "Mock exam", examType: "HSK_MOCK" };
      const active = { id: "active", status: "IN_PROGRESS", expiresAt: new Date(Date.now() + 60000), exam };
      return [
        { ...active, id: "expired", expiresAt: new Date(0) },
        { ...active, id: "quiz", exam: { ...exam, examType: "QUIZ" } },
        { ...active, id: "submitted", status: "SUBMITTED" },
        active,
      ];
    } },
    vocabularyProgress: { count: async ({ where }: { where: Record<string, unknown> }) => {
      if (!where.nextReviewAt) return 0;
      assert.equal(where.userId, "learner");
      assert.deepEqual(where.vocabulary, { archivedAt: null });
      return due ? 3 : 0;
    }, findFirst: async () => due ? {
      updatedAt: new Date("2026-03-05"), vocabulary: { trackId: "hsk-2" },
    } : null },
    listeningAttempt: { findMany: async () => [] },
    savedCourseWord: { count: async () => 0 },
    courseLessonProgress: { findMany: async () => rows },
  }, "study-next-progress");
  const get = async (track?: string) => {
    const response = await route.GET(new Request("https://example.test/api/mobile/bootstrap" + (track ? "?track=" + track : "")));
    assert.equal(response.status, 200);
    return response.json();
  };
  for (const track of [undefined, "hsk-2"]) {
    const summary = await get(track);
    const expected = findCourseResume(rows, allCourseLessons, courseTrackList, track ? [track] : undefined)!;
    assert.equal(summary.stats.completedLessons, summarizeCourseLearningProgress(rows).completedLessons);
    assert.equal(summary.lastLessonSlug, expected.lastLessonSlug);
    assert.equal(summary.nextAction.href, expected.href);
    assert.equal(summary.nextAction.action, expected.action);
  }
  assert.equal((await get("hsk")).lastLessonSlug, rows[2].lessonSlug, "a zero-stamp visit still counts");
  rows[0].completedSteps = first.steps.map(step => step.id);
  const after = await get("hsk-2");
  assert.equal(after.stats.completedLessons, 1);
  assert.equal(after.lastLessonSlug, first.slug);
  assert.equal(after.nextAction.action, "Start next lesson");
  assert.equal(after.nextAction.href, findCourseResume(rows, allCourseLessons, courseTrackList, ["hsk-2"])!.href);
  const untouched = await get("hsk-5");
  assert.equal(untouched.nextAction.href, "/learn/" + courseTracks["hsk-5"].lessons[0].slug);
  assert.equal(untouched.lastLessonSlug, null);
  due = true;
  const dashboard = await get("hsk-2");
  assert.equal(dashboard.nextAction.href, "/vocabulary?due=1&track=hsk-2");
  assert.equal(dashboard.lastLessonSlug, first.slug);
  assert.deepEqual(dashboard.courseAction, after.nextAction);
  assert.equal(dashboard.stats.dueWords, 3);
  assert.equal(dashboard.activeExam.attemptId, "active");
  assert.equal(dashboard.activeExam.slug, "mock");
});

function question(section: string, number: number) {
  return {
    id: "q" + number, section, questionText: "Question " + number,
    pinyin: null, englishTranslation: null, audioUrl: null,
    optionA: "Yes", optionB: "No", optionC: "", optionD: "", optionE: "",
    correctAnswer: "A", explanation: "Answer A",
    presentation: section === "WRITING" ? { number, part: "Writing", responseMode: "TEXT_REVIEW" } : null,
  };
}

test("results retain the web score scale, practice pass and self-review treatment for a completed attempt", async () => {
  const attempt = {
    id: "a1", exam: { id: "paper", title: "Practice", slug: "hsk-4-practice", hskLevel: 4 },
    score: 33.33, correctCount: 2, incorrectCount: 4,
    answers: { 1: 0, 2: 0, 3: 1, 4: 1, 5: 1, 6: 1 } as Record<number, number | string>,
    questionSnapshot: [question("LISTENING", 1), ...[2, 3, 4, 5, 6].map(n => question("READING", n))],
    reviewQuestionIds: [], questionPractice: [] as Array<{ questionId: string; nextReviewAt: null }>,
  };
  let projection: Record<string, unknown> = {};
  const route = await loadRoute("results/[attemptId]", {
    examAttempt: { findMany: async ({ select }: { select: Record<string, unknown> }) => {
      projection = select;
      return [attempt];
    } },
  }, "completed-exam-practice");
  const read = async () => {
    const response = await route.GET(new Request("https://example.test"), { params: Promise.resolve({ attemptId: attempt.id }) });
    assert.equal(response.status, 200);
    return (await response.json()).result;
  };
  const practice = await read();
  assert.equal(practice.slug, attempt.exam.slug);
  assert.equal((projection.exam as { select: { slug: boolean } }).select.slug, true);
  assert.equal(projection.score, true);
  assert.equal(practice.review.percentage, 33.33);
  assert.equal(practice.practicePoints, 120);
  assert.equal(practice.isPassed, true);
  assert.equal(practice.retryAvailable, true);
  attempt.exam.slug = "hsk-2-practice";
  const basic = await read();
  assert.equal(basic.practicePoints, null);
  assert.equal(basic.isPassed, false);
  attempt.exam.slug = "hsk-4-practice";
  attempt.questionSnapshot.push(question("WRITING", 7));
  attempt.answers[7] = "写作";
  attempt.questionPractice.push({ questionId: "q7", nextReviewAt: null });
  const writing = await read();
  assert.equal(writing.practicePoints, null);
  assert.equal(writing.isPassed, null);
  assert.deepEqual(writing.reviewedQuestionIds, ["q7"]);
});
