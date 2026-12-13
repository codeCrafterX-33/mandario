import assert from "node:assert/strict";
import { resolve } from "node:path";
import test from "node:test";
import esmock from "esmock";
import { createQuestionSnapshot } from "../lib/exam-question-snapshot";
import type { StoredQuestion } from "../lib/exam-questions";

const questions: StoredQuestion[] = ["LISTENING", "READING"].map((section, i) => ({
  id: "question-" + i,
  section: section as StoredQuestion["section"],
  questionText: "Choose",
  pinyin: null,
  englishTranslation: null,
  audioUrl: null,
  optionA: "Yes",
  optionB: "No",
  optionC: "",
  optionD: "",
  optionE: "",
  correctAnswer: "A",
  explanation: "Example",
}));
const paper = {
  code: "test",
  audioUrl: "/api/exam-media/test/listening.mp3",
  listeningSeconds: 60,
  transferSeconds: 60,
  readingSeconds: 180,
};

// Use both real write entry points, including their deadline checks and scoring,
// with one shared, conditional in-memory row. No database or network access.
async function fixture(elapsedSeconds = 0) {
  const startedAt = new Date(Date.now() - elapsedSeconds * 1000);
  const row = {
    id: "first",
    userId: "learner",
    status: "IN_PROGRESS",
    progressRevision: 0,
    startedAt,
    expiresAt: new Date(startedAt.getTime() + 300_000),
    durationSeconds: 300,
    currentQuestionIndex: 0,
    answers: {} as Record<number, number>,
    reviewQuestionIds: [] as number[],
    exam: { id: "paper", questions },
    questionSnapshot: createQuestionSnapshot(questions, paper),
  };
  type Where = Pick<typeof row, "id" | "userId" | "status" | "progressRevision"> & {
    expiresAt: { gt?: Date; equals?: Date; lte?: Date };
  };
  const db = {
    examAttempt: {
      findFirst: async ({ where }: { where: Partial<Where> }) =>
        where.id === row.id && where.userId === row.userId ? structuredClone(row) : null,
      updateMany: async ({ where, data }: { where: Where; data: Partial<typeof row> }) => {
        const deadline = where.expiresAt;
        if (
          where.id !== row.id ||
          where.userId !== row.userId ||
          where.status !== row.status ||
          where.progressRevision !== row.progressRevision ||
          (deadline.gt && row.expiresAt <= deadline.gt) ||
          (deadline.equals && row.expiresAt.getTime() !== deadline.equals.getTime()) ||
          (deadline.lte && row.expiresAt > deadline.lte)
        )
          return { count: 0 };
        Object.assign(row, data);
        return { count: 1 };
      },
    },
  };
  const mocks = {
    "server-only": {},
    "@clerk/nextjs/server": { auth: async () => ({ userId: row.userId }) },
    [resolve("lib/clerk-user-sync.ts")]: { syncCurrentClerkUser: async () => row.userId },
    [resolve("lib/course-membership.ts")]: { canAccessLearningLibrary: async () => true },
    [resolve("lib/env-flags.ts")]: { isClerkConfigured: () => true, isDatabaseConfigured: () => true },
    [resolve("lib/prismadb.ts")]: { prismadb: db },
  };
  const common = {
    ...mocks,
    [resolve("lib/exam-finalization.ts")]: await esmock.strict(resolve("lib/exam-finalization.ts"), mocks),
  };
  const web = await esmock.strict(resolve("app/exam/[slug]/attempt/actions.ts"), common);
  const native = await esmock.strict(resolve("app/api/mobile/attempts/[attemptId]/route.ts"), {
    ...common,
    [resolve("lib/mobile-api.ts")]: await esmock.strict(resolve("lib/mobile-api.ts"), mocks),
  });
  const expiresAt = row.expiresAt.toISOString();
  const input = (baseRevision: number, selectedAnswers: Record<number, number>) => ({
    id: row.id,
    expiresAt,
    baseRevision,
    currentQuestionIndex: 0,
    reviewQuestionIds: [],
    selectedAnswers,
  });
  async function mobile(body: object, method: "PATCH" | "POST" = "PATCH") {
    const result = await native[method](
      new Request("https://example.test/api/mobile/attempts/first", {
        method,
        body: JSON.stringify(body),
      }),
      { params: Promise.resolve({ attemptId: row.id }) },
    );
    assert.equal(result.status, 200);
    return result.json();
  }
  return { web, mobile, row, input };
}

test("mobile saves Q1, stale web navigation cannot replace it by incrementing the old counter", async () => {
  const { web, mobile, row, input } = await fixture();
  assert.equal((await mobile(input(0, { 1: 0 }))).accepted, true);
  const stale = input(0, { 2: 1 });
  assert.equal((await web.saveAttemptProgress({ ...stale, progressRevision: 1 })).accepted, false);
  const replay = await web.saveAttemptProgress({ ...stale, progressRevision: 2, currentQuestionIndex: 1 });
  assert.equal(replay.accepted, false);
  assert.deepEqual(replay.savedState.selectedAnswers, { 1: 0 });
  assert.equal(replay.progressRevision, 1);
  assert.deepEqual(row.answers, { 1: 0 });
  const staleSubmit = await web.submitAttempt({ ...stale, progressRevision: 3 });
  assert.equal(staleSubmit.accepted, false);
  assert.equal(row.status, "IN_PROGRESS");
  assert.equal(row.progressRevision, 1);
  assert.equal((await web.submitAttempt(input(1, { 1: 0, 2: 1 }))).status, "SUBMITTED");
  assert.deepEqual(row.answers, { 1: 0, 2: 1 });
});

test("web saves one revision; stale mobile edits and submission must reload before advancing", async () => {
  const { web, mobile, row, input } = await fixture();
  const first = await web.saveAttemptProgress({ ...input(0, { 1: 1 }), progressRevision: 49 });
  assert.equal(first.progressRevision, 1);
  for (const method of ["PATCH", "POST"] as const) {
    const stale = await mobile(input(0, { 2: 0 }), method);
    assert.equal(stale.accepted, false);
    assert.equal(row.status, "IN_PROGRESS");
    assert.deepEqual(row.answers, { 1: 1 });
  }
  assert.equal((await mobile(input(1, { 1: 1, 2: 0 }), "POST")).status, "SUBMITTED");
  assert.equal((await web.saveAttemptProgress(input(1, {}))).accepted, false);
  assert.deepEqual(row.answers, { 1: 1, 2: 0 });
});

test("simultaneous web and native saves cannot both win the same revision", async () => {
  const { web, mobile, row, input } = await fixture();
  const [a, b] = await Promise.all([web.saveAttemptProgress(input(0, { 1: 1 })), mobile(input(0, { 2: 0 }))]);
  assert.equal(Number(a.accepted) + Number(b.accepted), 1);
  assert.equal(row.progressRevision, 1);
  assert.deepEqual(row.answers, a.accepted ? { 1: 1 } : { 2: 0 });
});

test("unbased legacy web requests and invalid sheets cannot erase confirmed progress", async () => {
  const { web, row, input } = await fixture();
  row.answers = { 1: 0 };
  const old = { ...input(0, { 2: 1 }), baseRevision: undefined, progressRevision: 10 };
  assert.equal((await web.submitAttempt(old)).accepted, false);
  await assert.rejects(
    web.saveAttemptProgress({ ...input(0, {}), selectedAnswers: null }),
    /Invalid attempt/,
  );
  assert.deepEqual(row.answers, { 1: 0 });
  assert.equal(row.status, "IN_PROGRESS");
  assert.equal(row.progressRevision, 0);
});

test("reading starts once and refuses both a stale revision and a stale deadline", async () => {
  const { web, row, input } = await fixture(75);
  const before = row.expiresAt.getTime();
  assert.equal((await web.saveAttemptProgress(input(0, { 1: 0 }))).accepted, true);
  assert.equal((await web.saveAttemptProgress(input(0, { 1: 1 }), true)).accepted, false);
  assert.equal(row.expiresAt.getTime(), before);
  assert.equal((await web.saveAttemptProgress(input(1, { 1: 0 }), true)).accepted, true);
  assert.ok(row.expiresAt.getTime() < before);
  assert.equal((await web.submitAttempt(input(2, {}))).accepted, false);
  assert.equal(row.status, "IN_PROGRESS");
});

test("a late listening edit returns the confirmed sheet before allowing final submission", async () => {
  const { web, row, input } = await fixture(145);
  row.answers = { 1: 0 };
  const response = await web.submitAttempt(input(0, { 1: 1, 2: 0 }));
  assert.equal(response.status, "IN_PROGRESS");
  assert.deepEqual(response.rejectedQuestionIds, [1]);
  assert.deepEqual(response.savedState.selectedAnswers, { 1: 0, 2: 0 });
  assert.deepEqual(row.answers, response.savedState.selectedAnswers);
  assert.equal((await web.submitAttempt(input(1, row.answers))).status, "SUBMITTED");
});

test("expiry finalizes only confirmed answers, including a conflicted tab's automatic submit", async () => {
  const { web, row, input } = await fixture(310);
  row.answers = { 1: 1 };
  const result = await web.submitAttempt(input(-1, { 2: 0 }));
  assert.equal(result.status, "AUTO_SUBMITTED");
  assert.equal(result.accepted, false);
  assert.deepEqual(row.answers, { 1: 1 });
});

test("mobile submission crossing a phase boundary returns canonical answers before scoring a final submission", async () => {
  const { mobile, row, input } = await fixture(140);
  row.answers = { 1: 0 };
  const clipped = await mobile(input(0, { 1: 1, 2: 1 }), "POST");
  assert.equal(clipped.status, "IN_PROGRESS");
  assert.deepEqual(clipped.savedState.selectedAnswers, { 1: 0, 2: 1 });
  assert.deepEqual(clipped.rejectedQuestionIds, [1]);
  const confirmed = await mobile(input(clipped.progressRevision, clipped.savedState.selectedAnswers), "POST");
  assert.equal(confirmed.status, "SUBMITTED");
});
