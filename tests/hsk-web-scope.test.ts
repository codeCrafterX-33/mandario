import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import esmock from "esmock";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { courseTracks } from "../lib/chinese-course";
import { buildCourseVocabularyEntries } from "../lib/course-vocabulary";
import { selectVocabularyStudyDeck } from "../lib/vocabulary-study-view";

Object.assign(globalThis, { React });

test("HSK 1 excludes Elementary cards without removing their saved or due reviews", () => {
  const items = buildCourseVocabularyEntries();
  const id = "course:elementary-1:l25:方言";
  const scope = { selectedLevel: 1, selectedTrack: "all", selectedLesson: "all", query: "" } as const;
  const state = { mastery: { [id]: 2 }, dueIds: new Set([id]), savedWords: new Set(["方言"]) };
  const level = selectVocabularyStudyDeck(items, scope, "all", state);
  assert.ok(level.some(item => item.trackId === "hsk-1" && item.hanzi === "你好"));
  assert.equal(level.filter(item => item.trackId === "elementary-1").length, 0);
  for (const filter of ["saved", "due"] as const) {
    assert.deepEqual(selectVocabularyStudyDeck(items, scope, filter, state), []);
    for (const selectedTrack of ["all", "elementary-1"] as const) {
      const deck = selectVocabularyStudyDeck(items, { ...scope, selectedLevel: "all", selectedTrack }, filter, state);
      assert.deepEqual(deck.map(item => item.id), [id]);
    }
  }
});

test("the HSK level filter still includes standalone cards and chooses HSK over studied Elementary duplicates", () => {
  const card = { hanzi: "你", pinyin: "nǐ", english: "you", hskLevel: 1, audioUrl: null };
  const items = [
    { ...card, id: "e", trackId: "elementary-1" },
    { ...card, id: "h", trackId: "hsk-1" },
    { ...card, hanzi: "我", id: "standalone", trackId: null },
  ];
  const state = { mastery: { e: 4 }, dueIds: new Set<string>(), savedWords: new Set<string>() };
  const deck = selectVocabularyStudyDeck(items, {
    selectedLevel: 1, selectedTrack: "all", selectedLesson: "all", query: "",
  }, "all", state);
  assert.deepEqual(deck.map(item => item.id), ["h", "standalone"]);
});

async function loadBriefing() {
  const { default: Page } = await esmock.strict(path.resolve("app/exam/[slug]/start/page.tsx"), {
    "next/link": { default: () => null },
    [path.resolve("components/exam/BeginExamButton.tsx")]: { BeginExamButton: () => null },
    [path.resolve("components/exam/ExamPaintedBackground.tsx")]: { ExamPaintedBackground: () => null },
    [path.resolve("lib/clerk-user-sync.ts")]: { syncCurrentClerkUser: async () => "fixture" },
    [path.resolve("lib/course-membership.ts")]: { canAccessLearningLibrary: async () => true },
    [path.resolve("lib/prismadb.ts")]: { prismadb: {
      examAttempt: { findFirst: async () => null },
      exam: { findUnique: async ({ where: { slug } }: { where: { slug: string } }) => {
        const code = slug.slice(6);
        if (code === "custom") return {
          title: "Custom", slug, hskLevel: 5, questionCount: 2,
          questions: [{ section: "LISTENING" }, { section: "READING" }],
          paperConfig: { code, audioUrl: "/api/exam-media/custom/listening.mp3", listeningSeconds: 30, transferSeconds: 0, readingSeconds: 60 },
        };
        const paper = JSON.parse(readFileSync(`content/exams/${code}/paper.json`, "utf8"));
        return { ...paper, title: code, hskLevel: Number(slug[4]), questionCount: paper.questions.length };
      } },
    } },
  });
  return async (slug: string) => renderToStaticMarkup(await Page({ params: Promise.resolve({ slug }) }));
}

test("the start briefing calls all four no-writing HSK 3–6 samples listening and reading practice", async () => {
  const open = await loadBriefing();
  for (const slug of ["hsk-5-h50000", "hsk-6-h61000", "hsk-3-h30000", "hsk-4-h40000"]) {
    const html = await open(slug);
    assert.doesNotMatch(html, /full paper/i, slug);
    assert.match(html, /listening and reading practice/i, slug);
    assert.match(html, /HSK 2\.0/, slug);
  }
});

test("HSK 1 and 2 archive papers are complete without writing and identify their edition", async () => {
  const open = await loadBriefing();
  for (const slug of ["hsk-1-h10901", "hsk-2-h21004"]) {
    const html = await open(slug);
    assert.match(html, /full paper/i, slug);
    assert.match(html, /HSK 2\.0/, slug);
  }
});

test("an unregistered two-section mock gets a practice label, not an assumed edition", async () => {
  const open = await loadBriefing();
  const html = await open("hsk-5-custom");
  assert.match(html, /listening and reading practice/i);
  assert.doesNotMatch(html, /full paper|HSK 2\.0/i);
});

test("level browsing does not advertise section-only papers as full exams", async () => {
  const { HskLevelPage } = await esmock.strict(path.resolve("components/hsk/HskLevelPage.tsx"), {
    "next/link": { default: () => null },
    "@clerk/nextjs/server": { auth: () => assert.fail("No auth") },
    [path.resolve("lib/env-flags.ts")]: { isClerkConfigured: () => false, isDatabaseConfigured: () => true },
    [path.resolve("lib/prismadb.ts")]: { prismadb: { exam: { findMany: async () => [{
      id: "fixture", title: "H61000", slug: "hsk-6-h61000", hskLevel: 6, examType: "HSK_MOCK",
      price: 0, subjects: ["Listening", "Reading"], duration: 90, questionCount: 100,
    }] } } },
    [path.resolve("components/hsk/HskStudyScene.tsx")]: { HskStudyScene: () => null },
    [path.resolve("components/mascot/LaoshiMessage.tsx")]: { LaoshiMessage: () => null },
    [path.resolve("components/hsk/hsk-novu.css")]: {},
    [path.resolve("components/hsk/hsk-level-page.css")]: {},
  });
  const html = renderToStaticMarkup(await HskLevelPage({ level: 6 }));
  assert.doesNotMatch(html, /full HSK exams/i);
  assert.match(html, /listening and reading practice/i);
  assert.match(html, /HSK 2\.0/);
});

test("the exam studio explains which legacy levels omit writing before choosing a mock", async () => {
  const { HskNovuExperience } = await esmock.strict(path.resolve("components/hsk/HskNovuExperience.tsx"), {
    "next/link": { default: () => null },
    [path.resolve("components/hsk/HskDepthExplorer.tsx")]: { HskDepthExplorer: () => null },
    [path.resolve("components/mascot/LaoshiMessage.tsx")]: { LaoshiMessage: () => null },
    [path.resolve("components/hsk/hsk-novu.css")]: {},
  });
  const html = renderToStaticMarkup(React.createElement(HskNovuExperience, {
    mode: "index", categories: [], allCategories: [],
  }));
  assert.match(html, /HSK 2\.0/);
  assert.match(html, /levels 3–6[^.]*listening and reading[^.]*writing/i);
  assert.doesNotMatch(html, /official timed/i);
});

test("the HSK shelf identifies the edition and distinguishes taught words from advanced targets", async () => {
  type Shelf = { topBadge: string; lessons: { number: number; goals: string[] }[] };
  const shelves: Shelf[] = [];
  const common = {
    "next/link": { default: () => null },
    [path.resolve("components/learn/ContinueLearning.tsx")]: { ContinueLearning: () => null },
    [path.resolve("components/learn/BookShelfHero.tsx")]: {
      BookShelfHero: (props: Shelf) => { shelves.push(props); return null; },
    },
    [path.resolve("components/learn/course-library.css")]: {},
  };
  const { HskLevelsLanding } = await esmock.strict(path.resolve("components/learn/HskLevelsLanding.tsx"), {
    ...common,
    [path.resolve("components/mascot/LaoshiMascot.tsx")]: { LaoshiMascot: () => null },
  });
  const { default: Page } = await esmock.strict(path.resolve("app/learn/page.tsx"), {
    ...common,
    [path.resolve("lib/clerk-user-sync.ts")]: { getLearningProgressUserId: async () => null },
    [path.resolve("lib/study-next-progress.ts")]: { loadStudyNextProgress: () => assert.fail("No database") },
    [path.resolve("components/learn/CourseLibraryLanding.tsx")]: { CourseLibraryLanding: () => null },
    [path.resolve("components/learn/CourseRoadmap.tsx")]: { CourseRoadmap: () => null },
    [path.resolve("components/learn/HskLevelsLanding.tsx")]: { HskLevelsLanding },
    [path.resolve("components/learn/learn.css")]: {},
  });
  renderToStaticMarkup(await Page({ searchParams: Promise.resolve({ track: "hsk" }) }));
  const [shelf] = shelves;
  assert.match(shelf.topBadge, /HSK 2\.0/);
  for (const [level, target] of [[5, "1,300"], [6, "2,500"]] as const) {
    const goals = shelf.lessons.find(lesson => lesson.number === level)!.goals.join(" ");
    const reference: string[] = JSON.parse(readFileSync(`content/course/hsk-${level}/official-vocabulary.json`, "utf8"));
    const lessons = courseTracks[`hsk-${level}`].lessons;
    const taught = reference.filter(word => lessons.some(lesson => lesson.words.some(card => card.hanzi === word)));
    assert.match(goals, new RegExp(`cards cover ${taught.length.toLocaleString("en-US")} of ${target} `, "i"));
  }
});
