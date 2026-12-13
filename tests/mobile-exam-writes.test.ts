import assert from "node:assert/strict";
import { resolve } from "node:path";
import test from "node:test";
import esmock from "esmock";
import { createAttemptSync, type AttemptDraft } from "../mobile/src/features/exam/attemptSync";

const questions = ["one", "two"].map((id) => ({
  id, section: "READING", questionText: id, pinyin: null, englishTranslation: null,
  audioUrl: null, optionA: "Yes", optionB: "No", optionC: "", optionD: "", optionE: "",
  correctAnswer: "A", explanation: "Example",
}));
const exam = { id: "paper", slug: "sample", duration: 30, paperConfig: null, price: 0, questions };
const context = { params: Promise.resolve({ attemptId: "first", slug: exam.slug }) };
const url = "https://example.test/api/mobile/";

function attempt() {
  return {
    id: "first", examId: exam.id, userId: "learner", status: "IN_PROGRESS",
    startedAt: new Date(), expiresAt: new Date(Date.now() + 1_800_000), durationSeconds: 1800,
    progressRevision: 0, answers: {} as Record<string, number>, currentQuestionIndex: 0,
    reviewQuestionIds: [], exam, questionSnapshot: questions as unknown,
  };
}

type Row = ReturnType<typeof attempt>;
type Where = Partial<Pick<Row, "id" | "examId" | "userId" | "status" | "progressRevision">> & {
  expiresAt?: { gt?: Date; equals?: Date; lte?: Date };
};

// Model the partial unique index and the predicates on the actual conditional update.
function matches(row: Row, { expiresAt, ...filters }: Where) {
  return Object.entries(filters).every(([field, value]) => row[field as keyof Row] === value)
    && (!expiresAt?.gt || row.expiresAt > expiresAt.gt)
    && (!expiresAt?.lte || row.expiresAt <= expiresAt.lte)
    && (!expiresAt?.equals || row.expiresAt.getTime() === expiresAt.equals.getTime());
}

async function fixture(rows: Row[] = [attempt()]) {
  const db = {
    exam: { findUnique: async () => exam },
    examAttempt: {
      findFirst: async ({ where }: { where: Where }) => structuredClone(rows.find((row) => matches(row, where)) ?? null),
      updateMany: async ({ where, data }: { where: Where; data: Partial<Row> }) => {
        const found = rows.filter((row) => matches(row, where));
        for (const row of found) Object.assign(row, data);
        return { count: found.length };
      },
      create: async ({ data }: { data: Partial<Row> }) => {
        if (rows.some((row) => matches(row, { userId: data.userId, examId: data.examId, status: "IN_PROGRESS" }))) {
          throw Object.assign(new Error("Duplicate active attempt"), { code: "P2002" });
        }
        const created = { ...attempt(), ...data, id: "fresh" };
        rows.push(created);
        return structuredClone(created);
      },
    },
  };
  const mocks = {
    "server-only": {},
    [resolve("lib/env-flags.ts")]: { isClerkConfigured: () => true, isDatabaseConfigured: () => true },
    [resolve("lib/clerk-user-sync.ts")]: { syncCurrentClerkUser: async () => "learner" },
    [resolve("lib/course-membership.ts")]: { canAccessLearningLibrary: async () => true },
    [resolve("lib/prismadb.ts")]: { prismadb: db },
  };
  const imports = {
    ...mocks,
    [resolve("lib/exam-finalization.ts")]: await esmock.strict(resolve("lib/exam-finalization.ts"), mocks),
    [resolve("lib/mobile-api.ts")]: await esmock.strict(resolve("lib/mobile-api.ts"), mocks),
  };
  const route = await esmock.strict(resolve("app/api/mobile/attempts/[attemptId]/route.ts"), imports);
  const start = await esmock.strict(resolve("app/api/mobile/exams/[slug]/start/route.ts"), imports);
  const detail = await esmock.strict(resolve("app/api/mobile/exams/[slug]/route.ts"), imports);
  return {
    rows,
    get: async () => (await route.GET(new Request(url + "attempts/first"), context)).json(),
    detail: async () => (await detail.GET(new Request(url + "exams/sample"), context)).json(),
    start: async () => (await start.POST(new Request(url + "exams/sample/start", { method: "POST" }), context)).json(),
    write: async (body: object, method: "PATCH" | "POST" = "PATCH") => {
      const response = await route[method](new Request(url + "attempts/first", {
        method, body: JSON.stringify({
          expiresAt: rows[0].expiresAt.toISOString(), currentQuestionIndex: 0, selectedAnswers: { 1: 0 },
          reviewQuestionIds: [], ...body,
        }),
      }), context);
      return { http: response.status, ...await response.json() };
    },
  };
}

test("two devices: neither navigation nor submission can replay a rejected sheet with a higher counter", async () => {
  const { get, write, rows } = await fixture();
  const [a, b] = await Promise.all([get(), get()]);
  assert.equal((await write({ baseRevision: a.progressRevision, progressRevision: 1 })).accepted, true);
  const stale = { baseRevision: b.progressRevision, selectedAnswers: { 2: 1 } };
  assert.equal((await write({ ...stale, progressRevision: 1 })).accepted, false);
  for (const method of ["PATCH", "POST"] as const) {
    const replay = await write({ ...stale, progressRevision: 2, currentQuestionIndex: 1 }, method);
    assert.notEqual(replay.accepted, true);
    assert.deepEqual(rows[0].answers, { 1: 0 });
    assert.equal(rows[0].status, "IN_PROGRESS");
    assert.equal(rows[0].progressRevision, 1);
  }
});

test("a reopened device merges only chosen changes against a fresh server revision, never a second race", async () => {
  const { get, write, rows } = await fixture();
  const initial = await get();
  const backups: Array<AttemptDraft | null> = [];
  const send = async (kind: string, body: AttemptDraft) => {
    assert.equal(kind, "save");
    assert.equal("baseSheet" in body, false, "the device baseline must not be sent to the server");
    return write(body);
  };
  const first = createAttemptSync(initial, null, send, draft => backups.push(draft));
  first.edit({ selectedAnswers: { 2: 1 } });
  assert.deepEqual(backups.at(-1)?.baseSheet?.selectedAnswers, {});
  await write({ baseRevision: 0, selectedAnswers: { 1: 0 }, reviewQuestionIds: [1] });
  assert.equal(await first.flush("save"), "conflict");
  first.dispose();
  const original = backups.at(-1)!;
  const resumed = createAttemptSync(await get(), structuredClone(original), send, draft => backups.push(draft));
  const changes = resumed.compare(await get())!;
  assert.deepEqual(changes.map(row => [row.key, row.localOnly]), [["answer:2", true]]);
  await write({ baseRevision: 1, selectedAnswers: { 1: 1 }, reviewQuestionIds: [1] });
  assert.equal(await resumed.reconcile(["answer:2"], Date.now()), "conflict");
  assert.equal(backups.at(-1), original);
  assert.deepEqual(rows[0].answers, { 1: 1 });
  assert.equal(await resumed.reconcile(["answer:2"], Date.now()), "ignored");
  resumed.compare(await get());
  assert.equal(await resumed.reconcile(["answer:2"], Date.now()), "saved");
  assert.equal(backups.at(-1), null);
  assert.equal(rows[0].progressRevision, 3);
  assert.deepEqual(rows[0].answers, { 1: 1, 2: 1 });
  assert.deepEqual(rows[0].reviewQuestionIds, [1]);
});

test("reject unbased legacy writes and invalid revisions without clearing stored work", async () => {
  const row = { ...attempt(), answers: { 1: 0 }, progressRevision: 1 };
  const { write } = await fixture([row]);
  for (const baseRevision of [undefined, -1, 1.5, 2_147_483_647, "1", null]) {
    const response = await write({ baseRevision, progressRevision: 2, selectedAnswers: { 2: 1 } });
    assert.ok(response.http >= 400 && response.http < 500);
  }
  assert.equal((await write({ baseRevision: 1, selectedAnswers: null })).http, 400);
  assert.deepEqual(row.answers, { 1: 0 });
  assert.equal(row.progressRevision, 1);
});

test("same-base writes race safely; only an acknowledged base can submit", async () => {
  const { write, rows } = await fixture();
  const results = await Promise.all([write({ baseRevision: 0 }), write({ baseRevision: 0, selectedAnswers: { 2: 1 } })]);
  assert.equal(results.filter((r) => r.accepted === true).length, 1);
  assert.equal(results.filter((r) => r.accepted === false).length, 1);
  const saved = structuredClone(rows[0].answers);
  assert.equal((await write({ baseRevision: 0 }, "POST")).accepted, false);
  assert.deepEqual(rows[0].answers, saved);
  const submitted = await write({ baseRevision: 1, selectedAnswers: saved }, "POST");
  assert.equal(submitted.status, "SUBMITTED");
  assert.equal(submitted.progressRevision, 2);
  assert.equal((await write({ baseRevision: 2 })).accepted, false);
});

test("start-reading uses the same revision guard and invalidates writes with the old deadline", async () => {
  const row = attempt();
  row.startedAt = new Date(Date.now() - 80_000);
  row.questionSnapshot = { questions, paper: {
    code: "sample", audioUrl: "/api/exam-media/test/a.mp3",
    listeningSeconds: 60, transferSeconds: 120, readingSeconds: 1620,
  } };
  const { write } = await fixture([row]);
  const expiresAt = row.expiresAt.toISOString();
  assert.equal((await write({ baseRevision: 0 })).accepted, true);
  assert.equal((await write({ baseRevision: 0, startReading: true })).accepted, false);
  assert.equal(row.expiresAt.toISOString(), expiresAt);
  assert.equal((await write({ baseRevision: 1, startReading: true })).accepted, true);
  assert.notEqual(row.expiresAt.toISOString(), expiresAt);
  assert.equal((await write({ baseRevision: 2, expiresAt })).accepted, false);
});

test("an expired write scores only confirmed answers and never revives the attempt", async () => {
  const row = { ...attempt(), expiresAt: new Date(Date.now() - 1000), answers: { 1: 0 } };
  const { write } = await fixture([row]);
  const result = await write({ baseRevision: 0, selectedAnswers: { 2: 1 } }, "POST");
  assert.equal(result.accepted, false);
  assert.equal(result.status, "AUTO_SUBMITTED");
  assert.deepEqual(row.answers, { 1: 0 });
});

test("attempt GET supplies the server clock and finalizes elapsed exams using only saved answers", async () => {
  const row = attempt();
  const { get } = await fixture([row]);
  const before = Date.now();
  const live = await get();
  assert.ok(live.serverNow >= before && live.serverNow <= Date.now());
  row.expiresAt = new Date(before - 1000);
  row.answers = { 1: 1 };
  const expired = await get();
  assert.equal(expired.status, "AUTO_SUBMITTED");
  assert.deepEqual(row.answers, { 1: 1 });
  assert.equal(row.status, "AUTO_SUBMITTED");
});

test("start creates one new paper or resumes the live attempt without changing its timer", async () => {
  const { start, rows } = await fixture([]);
  const fresh = await start();
  assert.equal(fresh.attemptId, "fresh");
  assert.equal(fresh.resumed, false);
  const before = structuredClone(rows[0]);
  const resumed = await start();
  assert.equal(resumed.attemptId, "fresh");
  assert.equal(resumed.resumed, true);
  assert.deepEqual(rows, [before]);
});

test("expired active rows are finalized once; concurrent starts share a new attempt and preserve history", async () => {
  const old = { ...attempt(), expiresAt: new Date(Date.now() - 1000), answers: { 1: 0 }, progressRevision: 3 };
  const { start, detail, rows } = await fixture([old]);
  assert.equal((await detail()).activeAttempt, null);
  const results = await Promise.all([start(), start()]);
  assert.deepEqual(results.map((r) => r.attemptId), ["fresh", "fresh"]);
  assert.equal(rows.length, 2);
  assert.equal(old.status, "AUTO_SUBMITTED");
  assert.deepEqual(old.answers, { 1: 0 });
  assert.equal(old.progressRevision, 3);
  assert.deepEqual(rows[1].answers, {});
  assert.equal(rows[1].progressRevision, 0);
  assert.equal(rows[1].expiresAt.getTime() - rows[1].startedAt.getTime(), 1_800_000);
  assert.equal((await detail()).activeAttempt.attemptId, rows[1].id);
});

test("active exam DTO hides the exact-text key while the server can still score it", async () => {
  const row = attempt();
  row.questionSnapshot = [{
    ...questions[0], optionA: "BCA", optionB: "",
    presentation: { number: 1, part: "Arrange the phrases", responseMode: "TEXT_EXACT" },
  }];
  const { get, write } = await fixture([row]);
  const payload = await get();
  assert.deepEqual(payload.questions[0].options, []);
  assert.doesNotMatch(JSON.stringify(payload.questions), /BCA|correctAnswer|explanation/);
  await write({ baseRevision: 0, selectedAnswers: { 1: "BCA" } }, "POST");
  assert.equal((row as Row & { score: number }).score, 100);
});
