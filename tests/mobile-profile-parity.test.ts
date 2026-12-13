import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import esmock from "esmock";
import { hskReadiness } from "../lib/hsk-readiness";
import { courseTracks } from "../lib/chinese-course";

const file = (name: string) => path.resolve(process.cwd(), name);
type Options = { userId?: string | null; allowed?: boolean; configured?: boolean };
async function load(name: string, db: unknown, options: Options = {}) {
  const { userId = "learner", allowed = true, configured = true } = options;
  const mocks = {
    "server-only": {},
    [file("lib/env-flags.ts")]: { isClerkConfigured: () => configured, isDatabaseConfigured: () => configured },
    [file("lib/clerk-user-sync.ts")]: { syncCurrentClerkUser: async () => userId },
    [file("lib/course-membership.ts")]: { canAccessLearningLibrary: async () => allowed },
    [file("lib/prismadb.ts")]: { prismadb: db },
  };
  const api = file("lib/mobile-api.ts");
  const completed = file("lib/completed-exam-practice.ts");
  const practice = await esmock.strict(completed, mocks);
  const progress = file("lib/read-learning-progress.ts");
  const route = await esmock.strict(file("app/api/mobile/" + name + "/route.ts"), {
    ...mocks, [api]: await esmock.strict(api, mocks), [completed]: practice,
    [progress]: { readLearningProgress: async () => null },
  });
  return { get: (params = "") => route.GET(new Request("https://example.test/api/mobile/" + name + params)), practice };
}

test("mobile progress uses the web skill report for the last five mocks at the selected or latest level, not the current history page", async () => {
  const scopes: unknown[] = [];
  const sample = (section: string, number: number) => ({
    id: "q" + number, section, questionText: "Question " + number, pinyin: null,
    englishTranslation: null, audioUrl: null, optionA: "Yes", optionB: "No", optionC: "",
    optionD: "", optionE: "", correctAnswer: "A", explanation: "Answer A",
    presentation: section === "WRITING" ? { number, part: "Writing", responseMode: "TEXT_REVIEW" } : null,
  });
  const examAttempt = {
    count: async ({ where }: { where: { userId: string; exam?: object; expiresAt?: { gt?: Date; lte?: Date } } }) => {
      assert.equal(where.userId, "learner");
      return where.exam ? 2 : where.expiresAt?.gt ? 1 : where.expiresAt?.lte ? 2 : 3;
    },
    findFirst: async ({ where }: { where: { userId: string; exam: { examType: string }; status: { not: string } } }) => {
      assert.equal(where.userId, "learner");
      assert.equal(where.exam.examType, "HSK_MOCK");
      assert.equal(where.status.not, "IN_PROGRESS");
      return { exam: { hskLevel: 4 } };
    },
    findMany: async ({ where, select, take }: {
      where: { userId?: string; AND?: [{ userId: string }, { exam: object }] };
      select: { correctCount?: boolean }; take: number;
    }) => {
      if (where.AND) {
        scopes.push([where.AND[0].userId, where.AND[1].exam, take]);
        return [{
          id: "mock", exam: { id: "paper", title: "Mock", slug: "mock", hskLevel: 4 },
          score: 50, correctCount: 1, incorrectCount: 1, answers: { 1: 0, 2: 1, 3: "我" },
          questionSnapshot: [sample("LISTENING",1), sample("READING",2), sample("WRITING",3)],
          reviewQuestionIds: [], questionPractice: [],
        }];
      }
      assert.equal(where.userId, "learner");
      return [{ id: "a", status: "IN_PROGRESS", score: 0, expiresAt: new Date(0),
        correctCount: select.correctCount ? 2 : undefined, exam: { title: "Quiz", slug: "quiz" } }];
    },
  };
  const { get, practice } = await load("profile/progress", { examAttempt });
  const body = await (await get("?level=3&status=expired&page=200")).json();
  assert.equal(body.readiness?.level, 3);
  assert.equal(body.page, 1);
  assert.equal(body.attempts[0].correctCount, 2);
  assert.deepEqual(body.summary, { completed: 3, active: 1, expired: 2 });
  assert.equal(body.readiness.mockCount, 1);
  assert.equal(body.readiness.practice.lessonSlug, courseTracks["hsk-3"].lessons[0].slug);
  const defaultLevel = await (await get()).json();
  assert.equal(defaultLevel.readiness.level, 4);
  assert.deepEqual(scopes, [["learner", { examType: "HSK_MOCK", hskLevel: 3 }, 5], ["learner", { examType: "HSK_MOCK", hskLevel: 4 }, 5]]);
  const web = hskReadiness(await practice.completedExamPractice("learner", { exam: { examType: "HSK_MOCK", hskLevel: 3 } }, { take: 5 }));
  assert.deepEqual(body.readiness.skills, web.skills);
  assert.deepEqual(body.readiness.writing, web.writing);
  assert.equal(web.writing.pending, 1);
  assert.doesNotMatch(JSON.stringify(body.readiness), /questionSnapshot|我|"answers"/);
});

test("mobile profile retains the deadline for the exact expired attempt, not a replacement exam", async () => {
  const { get } = await load("profile", {
    user: { findUnique: async () => ({ id: "learner" }) },
    examAttempt: { findMany: async () => [{ id: "expired", examId: "test", status: "IN_PROGRESS", score: 0,
      updatedAt: new Date(0), expiresAt: new Date(0), exam: { slug: "test", title: "Test", examType: "HSK_MOCK", hskLevel: 1 } }] },
    exam: { findMany: async () => [{ id: "test", slug: "test", title: "Test", examType: "HSK_MOCK", hskLevel: 1 }] },
    learningGoal: { findUnique: async () => null }, personalStudyNote: { count: async () => 0 },
  });
  const body = await (await get()).json();
  assert.equal(body.recentAttempts[0].expiresAt, new Date(0).toISOString());
  assert.equal(body.resumeAttempt, null);
});

test("notes page and detail are account scoped, with legacy nonpaged reads preserved", async () => {
  type NoteRead = { where: { userId: string; id?: string }; take?: number; skip?: number };
  const calls: NoteRead[] = [];
  const { get } = await load("study-notes", { personalStudyNote: {
    count: async ({ where }: NoteRead) => { assert.deepEqual(where, { userId: "learner" }); return 7; },
    findMany: async (query: NoteRead) => { calls.push(query); return []; },
  } });
  const page = await (await get("?page=200")).json();
  assert.equal(page.page, 2);
  assert.equal(page.pages, 2);
  assert.equal(page.count, 7);
  assert.equal(calls[0].take, 6);
  assert.equal(calls[0].skip, 6);
  await get("?noteId=my-note");
  assert.deepEqual(calls[1].where, { userId: "learner", id: "my-note" });
  assert.equal((await get("?noteId=bad%2Fid")).status, 400);
  assert.deepEqual(await (await get()).json(), { notes: [] });
  assert.equal(calls[2].take, undefined);
});

test("account queries reject anonymous, disabled and unconfigured sessions before reading any learner data", async () => {
  for (const name of ["profile/progress", "study-notes"]) {
    for (const [flags, status] of [[{ userId: null }, 401], [{ allowed: false }, 403], [{ configured: false }, 503]] as const) {
      const { get } = await load(name, {}, flags);
      assert.equal((await get()).status, status);
    }
  }
});
