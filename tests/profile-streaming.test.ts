import assert from "node:assert/strict";
import { resolve } from "node:path";
import { PassThrough } from "node:stream";
import { test } from "node:test";
import esmock from "esmock";
import React, { createElement as h } from "react";
import { renderToPipeableStream } from "react-dom/server";

Object.assign(globalThis, { React });

const link = {
  default: ({ href, children }: React.PropsWithChildren<{ href: string }>) => h("a", { href }, children),
};
const childrenOnly = ({ children }: React.PropsWithChildren) => children;
const shellMocks = {
  "next/link": link,
  "next/navigation": {
    redirect: (url: string) => { throw new Error(`redirect:${url}`); },
    notFound: () => { throw new Error("not found"); },
  },
  [resolve("lib/clerk-user-sync.ts")]: { syncCurrentClerkUser: async () => "learner" },
};
const mascot = { [resolve("components/mascot/LaoshiMessage.tsx")]: { LaoshiMessage: childrenOnly } };

// Stream a real React document. Explicit promises let us inspect what is actually
// rendered before reads resolve, without depending on timers or a database.
async function stream(page: React.ReactNode) {
  const shell = Promise.withResolvers<void>();
  const complete = Promise.withResolvers<void>();
  let html = "";
  const sink = new PassThrough();
  sink.setEncoding("utf8");
  sink.on("data", chunk => { html += chunk; });
  sink.once("end", () => complete.resolve());
  const output = renderToPipeableStream(h("html", null, h("body", null, page)), {
    onShellReady() {
      output.pipe(sink);
      setImmediate(shell.resolve);
    },
    onShellError: shell.reject,
    onError: complete.reject,
  });
  await shell.promise;
  return { shell: html, finish: async () => { await complete.promise; return html; } };
}

test("dashboard keeps navigation and ready content while pending exam panels share one read and one announcement", async () => {
  const pending = Promise.withResolvers<unknown[]>();
  let reads = 0;
  const { default: Profile } = await esmock.strict(resolve("app/profile/page.tsx"), {
    ...shellMocks, ...mascot,
    [resolve("lib/admin-auth.ts")]: { isCurrentUserAdmin: async () => false },
    [resolve("lib/course-membership.ts")]: { canAccessLearningLibrary: async () => false },
    [resolve("lib/prismadb.ts")]: { prismadb: {
      user: { findUnique: async () => ({ firstName: "Mei" }) },
      examAttempt: { findMany: () => { reads++; return pending.promise; } },
      exam: { findMany: async () => [] },
    } },
    [resolve("components/exam/GlowingExamCard.tsx")]: { GlowingExamCard: childrenOnly },
    [resolve("components/profile/LearningProgressSummary.tsx")]: { LearningProgressSummary: () => "Ready lessons" },
    [resolve("components/profile/LearningGoalCard.tsx")]: { LearningGoalCard: () => "Ready goal" },
  });
  const page = await stream(await Profile());
  assert.match(page.shell, /href="\/profile\/progress"/);
  assert.match(page.shell, /Ready lessons/);
  assert.match(page.shell, /Ready goal/);
  assert.match(page.shell, /Check access/);
  assert.doesNotMatch(page.shell, /Completed exams|Start a quiz|Admin dashboard|Loading vocabulary/);
  assert.equal(page.shell.match(/role="status"/g)?.length, 1);
  pending.resolve([]);
  const ready = await page.finish();
  assert.match(ready, /Welcome, Mei/);
  assert.match(ready, /Start a quiz or exam/);
  assert.equal(reads, 1);
});

test("progress keeps filters and level links active and distinguishes filtered history from a first attempt", async () => {
  const history = Promise.withResolvers<unknown[]>();
  const readiness = Promise.withResolvers<unknown[]>();
  const { HskReadiness } = await esmock.strict(resolve("components/profile/HskReadiness.tsx"), {
    "next/link": link,
    [resolve("lib/prismadb.ts")]: { prismadb: {} },
    [resolve("lib/chinese-course.ts")]: {
      courseTracks: { "hsk-2": { lessons: [{ steps: [] }] } }, hskTrackIds: ["hsk-1", "hsk-2"],
    },
    [resolve("lib/completed-exam-practice.ts")]: { completedExamPractice: () => readiness.promise },
  });
  const { default: Progress } = await esmock.strict(resolve("app/profile/progress/page.tsx"), {
    ...shellMocks, ...mascot,
    [resolve("components/profile/HskReadiness.tsx")]: { HskReadiness },
    [resolve("components/profile/LearningProgressSummary.tsx")]: { LearningProgressSummary: () => "Ready lessons" },
    [resolve("components/profile/HistoryFilterSelect.tsx")]: { HistoryFilterSelect: ({ label }: { label: string }) => label },
    [resolve("app/profile/progress/progress.module.css")]: { default: {} },
    [resolve("lib/prismadb.ts")]: { prismadb: { examAttempt: {
      count: async ({ where }: { where: { exam?: object } }) => where.exam ? 0 : 1,
      findMany: () => history.promise,
    } } },
  });
  const page = await stream(await Progress({ searchParams: Promise.resolve({ level: "2" }) }));
  assert.match(page.shell, /Apply filters/);
  assert.match(page.shell, /Back to Profile/);
  assert.match(page.shell, /href="\/profile\/progress\?level=1#hsk-readiness"/);
  assert.match(page.shell, /Loading HSK readiness/);
  assert.match(page.shell, /Loading exam history/);
  assert.doesNotMatch(page.shell, /No matching attempts|Complete an HSK|Start a quiz/);
  history.resolve([]);
  readiness.resolve([]);
  const ready = await page.finish();
  assert.match(ready, /No attempts match these filters/);
  assert.match(ready, /Complete an HSK/);
  assert.doesNotMatch(ready, /Start a quiz/);
});

test("review sends the retry link before pending rows and only shows empty state after resolution", async () => {
  const rows = Promise.withResolvers<unknown[]>();
  const { default: Review } = await esmock.strict(resolve("app/profile/review/page.tsx"), {
    ...shellMocks, ...mascot,
    [resolve("app/profile/review/review.css")]: {},
    [resolve("components/ui/PaginationLinks.tsx")]: { PaginationLinks: () => null },
    [resolve("components/exam/QuestionBody.tsx")]: { QuestionBody: () => null },
    [resolve("lib/completed-exam-practice.ts")]: { completedExamPractice: () => rows.promise },
  });
  const page = await stream(await Review({ searchParams: Promise.resolve({}) }));
  assert.match(page.shell, /href="\/profile\/review\/retry"/);
  assert.match(page.shell, /Loading your review queue/);
  assert.doesNotMatch(page.shell, /to revisit on this page|Incorrect answers and questions/);
  rows.resolve([]);
  assert.match(await page.finish(), /Incorrect answers and questions/);
});

test("a pending retry preserves both the return link and the chosen attempt", async () => {
  const items = Promise.withResolvers<unknown[]>();
  const { PracticePage } = await esmock.strict(resolve("components/study/PracticePage.tsx"), {
    "next/link": link,
    [resolve("components/study/practice-session.css")]: {},
  });
  const { default: Retry } = await esmock.strict(resolve("app/profile/review/retry/page.tsx"), {
    "next/navigation": shellMocks["next/navigation"],
    [resolve("lib/clerk-user-sync.ts")]: { getLearningProgressUserId: async () => "learner" },
    [resolve("lib/completed-exam-practice.ts")]: {
      loadRetrySet: (owner: string, attempt: string) => {
        assert.deepEqual([owner, attempt], ["learner", "attempt-1"]);
        return items.promise;
      },
    },
    [resolve("components/study/PracticePage.tsx")]: { PracticePage },
    [resolve("app/profile/review/retry/retry-session.tsx")]: {
      RetrySession: ({ scoped }: { scoped: boolean }) => scoped ? "Scoped retry" : "All retries",
    },
  });
  const page = await stream(await Retry({ searchParams: Promise.resolve({ attempt: "attempt-1" }) }));
  assert.match(page.shell, /href="\/profile\/review"/);
  assert.match(page.shell, /Loading practice questions/);
  assert.doesNotMatch(page.shell, /Scoped retry|All retries/);
  items.resolve([]);
  assert.match(await page.finish(), /Scoped retry/);
});

test("notebook checks sign-in, access and note ownership before showing a pending reader", async () => {
  let userId: string | null = null;
  let access = false, catalogReads = 0;
  const catalog = Promise.withResolvers<object>();
  const note = { id: "owned", title: "Private lesson", content: "", lessonSlug: null, revision: 1 };
  const mocks = {
    ...shellMocks,
    [resolve("lib/clerk-user-sync.ts")]: { syncCurrentClerkUser: async () => userId },
    [resolve("lib/course-membership.ts")]: { canAccessLearningLibrary: async () => access },
    [resolve("lib/env-flags.ts")]: { isClerkConfigured: () => true, isDatabaseConfigured: () => true },
    [resolve("lib/prismadb.ts")]: { prismadb: { personalStudyNote: {
      findFirst: async ({ where }: { where: { userId: string; id: string } }) =>
        where.userId === "learner" && where.id === note.id ? note : null,
      count: async () => 1,
      findMany: async () => [note],
    } } },
    [resolve("lib/published-course-reader.ts")]: { getPublishedCourseCatalog: () => { catalogReads++; return catalog.promise; } },
    [resolve("components/study/StudyNotes.tsx")]: { StudyNotes: ({ notes }: { notes: typeof note[] }) => notes[0].title },
  };
  const { default: Note } = await esmock.strict(resolve("app/profile/notes/[noteId]/page.tsx"), mocks);
  const { default: Notes } = await esmock.strict(resolve("app/profile/notes/page.tsx"), mocks);
  const openNote = (noteId: string) => Note({ params: Promise.resolve({ noteId }) });
  await assert.rejects(openNote("owned"), /redirect:\/sign-in/);
  userId = "learner";
  await assert.rejects(openNote("owned"), /redirect:\/profile/);
  access = true;
  await assert.rejects(openNote("other"), /not found/);
  assert.equal(catalogReads, 0);
  const reader = await stream(await openNote("owned"));
  const list = await stream(await Notes({ searchParams: Promise.resolve({}) }));
  assert.match(reader.shell, /All study notes/);
  assert.match(reader.shell, /data-skeleton="reader"/);
  assert.match(list.shell, /Browse lesson revision/);
  assert.match(list.shell, /data-skeleton="list"/);
  assert.doesNotMatch(list.shell + reader.shell, /Private lesson/);
  catalog.resolve({ lessons: [] });
  assert.match(await reader.finish(), /Private lesson/);
  assert.match(await list.finish(), /Private lesson/);
});

test("settings shows no placeholder before auth and only Clerk's own fallback while pending", async () => {
  let userId: string | null = null;
  const { default: Settings } = await esmock.strict(resolve("app/profile/settings/[[...settings]]/page.tsx"), {
    "next/link": link,
    "next/navigation": shellMocks["next/navigation"],
    "@clerk/nextjs/server": { auth: async () => ({ userId }) },
    "@clerk/nextjs": { UserProfile: ({ fallback }: { fallback: React.ReactNode }) => fallback },
  });
  await assert.rejects(Settings(), /redirect:\/sign-in/);
  userId = "learner";
  const page = await stream(await Settings());
  assert.match(page.shell, /Your dashboard/);
  assert.match(page.shell, /Loading account settings/);
  assert.equal(page.shell.match(/role="status"/g)?.length, 1);
});
