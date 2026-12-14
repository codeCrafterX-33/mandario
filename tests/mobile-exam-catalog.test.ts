import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import esmock from "esmock";
import { registeredExamRecordings } from "../lib/exam-media";
import { formatPaperTime, paperDuration, withOneHourPaperDuration } from "../lib/hsk-paper";
import { examDuration, paperTiming } from "../mobile/src/features/exam/paperTime";

function archive(code: string) {
  const source = JSON.parse(readFileSync(`content/exams/${code}/paper.json`, "utf8"));
  return {
    id: code, slug: source.slug, title: code, hskLevel: Number(source.slug[4]),
    examType: "HSK_MOCK", duration: 60, price: "0", subjects: ["Listening", "Reading"],
    questionCount: source.questions.length, paperConfig: { ...source.paperConfig, sourceDigest: "private" },
    questions: source.questions.map(({ section }: { section: string }) => ({ section })),
  };
}

async function catalog(exams?: ReturnType<typeof archive>[]) {
  const category = { id: "category", slug: "practice", name: "Practice", description: "" };
  const db = {
    examCategory: { findMany: async ({ include }: { include: { exams: { select: Record<string, boolean> } } }) => [{
      ...category,
      exams: exams?.map(exam => Object.fromEntries(Object.entries(exam).filter(([key]) => include.exams.select[key]))),
    }] },
    exam: { findUnique: async ({ where }: { where: { slug: string } }) => ({
      ...exams?.find(exam => exam.slug === where.slug), category,
    }) },
    question: { groupBy: async () => exams?.flatMap(exam =>
      ["LISTENING", "READING", "WRITING"].map(section => ({
        section, examId: exam.id,
        _count: { _all: exam.questions.filter((q: { section: string }) => q.section === section).length },
      }))) },
  };
  const route = (name: string) => esmock.strict(resolve(`app/api/mobile/${name}/route.ts`), {
    [resolve("lib/env-flags.ts")]: { isDatabaseConfigured: () => !!exams },
    [resolve("lib/prismadb.ts")]: { prismadb: db },
    [resolve("lib/mobile-api.ts")]: {
      getOptionalMobileUserId: async () => null,
      mobileJson: (value: unknown, status = 200) => Response.json(value, { status }),
      mobileErrorResponse: (error: unknown) => { throw error; },
    },
  });
  const list = await route("exams");
  const detail = await route("exams/[slug]");
  const quizzes = await route("quizzes");
  return {
    list: async () => (await list.GET()).json(),
    quizzes: async () => (await quizzes.GET()).json(),
    detail: (slug: string) => detail.GET(null, { params: Promise.resolve({ slug }) }),
  };
}

test("mobile list and detail agree on HSK 2.0 full papers and listening/reading-only practice", async () => {
  const samples = ["h10901", "h20901", "h30000", "h40000", "h50000", "h61000"].map(archive);
  const api = await catalog(samples);
  const { categories } = await api.list();
  const summaries = categories[0].exams;
  for (const [index, sample] of samples.entries()) {
    const summary = summaries[index];
    const detail = await (await api.detail(sample.slug)).json();
    assert.equal(summary.paper?.edition, "HSK 2.0", sample.slug);
    assert.equal(summary.paper.scope, index < 2 ? "Full paper" : "Listening and reading practice");
    assert.equal(summary.paper.writingCount, 0);
    assert.equal(summary.paper.listeningCount + summary.paper.readingCount, sample.questionCount);
    assert.equal(summary.price, 0);
    assert.deepEqual(detail.exam.paper, summary.paper);
    assert.deepEqual(detail.listening, {
      audioUrl: sample.paperConfig.audioUrl, listeningSeconds: sample.paperConfig.listeningSeconds,
      transferSeconds: sample.paperConfig.transferSeconds, readingSeconds: sample.paperConfig.readingSeconds,
    });
    assert.doesNotMatch(JSON.stringify([summary, detail]), /paperConfig|sourceDigest|"questions"|correctAnswer/);
  }
});

test("neither a matching question total nor an unregistered code alone establishes a full archive paper", async () => {
  const shifted = archive("h10901");
  shifted.questions[0].section = "READING";
  const custom = archive("h20901");
  custom.paperConfig.code = "CUSTOM";
  const api = await catalog([shifted, custom]);
  const { categories } = await api.list();
  const [first, second] = categories[0].exams;
  assert.equal(first.paper?.scope, "Listening and reading practice");
  assert.equal(first.paper.listeningCount, 19);
  assert.equal(second.paper.edition, null);
  assert.equal(second.paper.scope, "Listening and reading practice");
});

test("all preview checkpoints and drills open without exposing an answer key or starting a session", async () => {
  const api = await catalog();
  const { checkpoints, skillDrills } = await api.quizzes();
  assert.ok(checkpoints.length && skillDrills.length);
  for (const quiz of [...checkpoints, ...skillDrills]) {
    const response = await api.detail(quiz.slug);
    assert.equal(response.status, 200, quiz.slug);
    const { exam, activeAttempt, listening, previewMode } = await response.json();
    assert.equal(exam.slug, quiz.slug);
    assert.equal(exam.questionCount, quiz.questionCount);
    assert.ok(exam.category.slug && exam.subjects.length);
    assert.doesNotMatch(JSON.stringify(exam), /"questions"|correctAnswer|explanation/);
    assert.equal(activeAttempt, null);
    assert.equal(listening, null);
    assert.equal(previewMode, true);
  }
  assert.equal((await api.detail("not-an-exam")).status, 404);
});

test("short preview samples do not claim to be full archive exams", async () => {
  const api = await catalog();
  const { categories } = await api.list();
  for (const slug of ["free-hsk-1-mock", "hsk-3-comprehensive-mock"]) {
    const { exam } = await (await api.detail(slug)).json();
    const listed = categories.flatMap((category: { exams: unknown[] }) => category.exams)
      .find((item: { slug: string }) => item.slug === slug);
    assert.equal(listed.title, exam.title);
    assert.doesNotMatch(exam.title, /full|comprehensive/i);
    assert.equal(exam.paper, null);
  }
});

test("the mobile confirmation matches web timing for every registered paper, including older API responses", async () => {
  const samples = registeredExamRecordings().map(({ directory }) => {
    const sample = archive(directory);
    if (sample.hskLevel === 2) sample.paperConfig = withOneHourPaperDuration(sample.paperConfig);
    sample.duration = Math.ceil(paperDuration(sample.paperConfig) / 60);
    return sample;
  });
  const api = await catalog(samples);
  for (const sample of samples) {
    const detail = await (await api.detail(sample.slug)).json();
    const { audioUrl, listeningSeconds, transferSeconds, readingSeconds } = sample.paperConfig;
    const expected = formatPaperTime(paperDuration(sample.paperConfig));
    const legacy = { ...detail, listening: { audioUrl, listeningSeconds } };
    for (const payload of [detail, legacy]) {
      const timing = paperTiming(payload);
      assert.ok(timing, sample.slug);
      assert.equal(timing.listeningSeconds, listeningSeconds, sample.slug);
      assert.equal(timing.transferSeconds, transferSeconds, sample.slug);
      assert.equal(timing.readingSeconds, readingSeconds, sample.slug);
      assert.equal(examDuration(payload), expected, sample.slug);
    }
    assert.doesNotMatch(JSON.stringify(detail), /sourceDigest|correctAnswer|_count/);
    if (sample.slug === "hsk-1-h10902") assert.equal(expected, "34 min 32 sec");
  }
});
