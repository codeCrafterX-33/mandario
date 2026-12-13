import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import esmock from "esmock";
import { buildPublishedCourseCatalog, bundledCourseCatalog } from "../lib/published-course-catalog";

const root = process.cwd();

async function loadMobileRoute(
  relativePath: string,
  options: {
    userId?: string | null;
    clerkConfigured?: boolean;
    dbConfigured?: boolean;
    hasAccess?: boolean;
    listeningCatalog?: () => typeof bundledCourseCatalog;
  } = {},
) {
  const {
    userId = null,
    clerkConfigured = false,
    dbConfigured = false,
    hasAccess = true,
  } = options;

  const mocks = {
    "server-only": {},
    [path.join(root, "lib/clerk-user-sync.ts")]: {
      syncCurrentClerkUser: async () => userId,
    },
    [path.join(root, "lib/course-membership.ts")]: {
      canAccessLearningLibrary: async () => hasAccess,
    },
    [path.join(root, "lib/env-flags.ts")]: {
      isClerkConfigured: () => clerkConfigured,
      isDatabaseConfigured: () => dbConfigured,
    },
    [path.join(root, "lib/prismadb.ts")]: {
      prismadb: { listeningAttempt: { findMany: async () => [] } },
    },
  };

  return esmock.strict(path.join(root, relativePath), {
    [path.join(root, "lib/mobile-api.ts")]: await esmock.strict(
      path.join(root, "lib/mobile-api.ts"),
      mocks,
    ),
    ...mocks,
    ...(relativePath === "app/api/mobile/listening/route.ts" && {
      [path.join(root, "lib/published-course-reader.ts")]: {
        getPublishedCourseCatalog: async () => options.listeningCatalog?.() ?? bundledCourseCatalog,
      },
    }),
  });
}

test("GET /api/mobile/placement returns placement stages", async () => {
  const route = await loadMobileRoute("app/api/mobile/placement/route.ts", {
    clerkConfigured: true, dbConfigured: true, userId: "learner",
  });
  const res = await route.GET();
  assert.equal(res.status, 200);
  const body = (await res.json()) as { stages: unknown[] };
  assert.ok(Array.isArray(body.stages) && body.stages.length > 0);
});

test("GET /api/mobile/characters returns HSK 1-2 catalogue and levelOrder", async () => {
  const route = await loadMobileRoute("app/api/mobile/characters/route.ts");
  const res = await route.GET();
  assert.equal(res.status, 200);
  const body = (await res.json()) as {
    catalogue: unknown[];
    levelOrder: { 1: string[]; 2: string[] };
  };
  assert.ok(Array.isArray(body.catalogue) && body.catalogue.length > 0);
  assert.ok(Array.isArray(body.levelOrder[1]) && body.levelOrder[1].length > 0);
  assert.ok(Array.isArray(body.levelOrder[2]) && body.levelOrder[2].length > 0);
});

test("GET /api/mobile/courses returns tracks in preview mode", async () => {
  const route = await loadMobileRoute("app/api/mobile/courses/route.ts");
  const res = await route.GET();
  assert.equal(res.status, 200);
  const body = (await res.json()) as { tracks: Array<{ id: string; lessonCount: number; totalLessons: number; lessons: Array<{ slug: string }> }>; previewMode: boolean };
  const elementary = body.tracks.find(({ id }) => id === "elementary-1");
  assert.equal(elementary?.totalLessons, 30);
  assert.equal(elementary?.lessonCount, elementary?.lessons.length);
  const hsk = body.tracks.filter(({ id }) => /^hsk-[1-6]$/.test(id));
  assert.equal(hsk.length, 6);
  assert.ok(hsk.every(({ lessonCount, totalLessons }) => totalLessons >= lessonCount));
  assert.notEqual(hsk.find(({ id }) => id === "hsk-2")?.lessons[0]?.slug, elementary?.lessons[0]?.slug);
  assert.equal(body.previewMode, true);
});

test("GET /api/mobile/quizzes returns checkpoints and skill drills in preview mode", async () => {
  const route = await loadMobileRoute("app/api/mobile/quizzes/route.ts");
  const res = await route.GET();
  assert.equal(res.status, 200);
  const body = (await res.json()) as {
    checkpoints: unknown[];
    skillDrills: unknown[];
    previewMode: boolean;
  };
  assert.ok(Array.isArray(body.checkpoints));
  assert.ok(Array.isArray(body.skillDrills));
  assert.equal(body.previewMode, true);
});

test("GET /api/mobile/exams returns preview categories when DB is unconfigured", async () => {
  const route = await loadMobileRoute("app/api/mobile/exams/route.ts");
  const res = await route.GET();
  assert.equal(res.status, 200);
  const body = (await res.json()) as {
    categories: unknown[];
    previewMode: boolean;
  };
  assert.ok(Array.isArray(body.categories) && body.categories.length > 0);
  assert.equal(body.previewMode, true);
});

test("GET /api/mobile/bootstrap returns preview overview when unconfigured", async () => {
  const route = await loadMobileRoute("app/api/mobile/bootstrap/route.ts");
  const res = await route.GET();
  assert.equal(res.status, 200);
  const body = (await res.json()) as {
    previewMode: boolean;
    lastLessonSlug: string | null;
    nextAction: { title: string; href: string };
    stats: Record<string, unknown>;
  };
  assert.equal(body.previewMode, true);
  assert.equal(body.lastLessonSlug, null);
  assert.ok(body.nextAction && typeof body.nextAction.title === "string");
  assert.ok(body.stats && typeof body.stats === "object");
});

test("GET /api/mobile/study-notes returns 401 when signed out", async () => {
  const route = await loadMobileRoute("app/api/mobile/study-notes/route.ts", {
    userId: null,
    clerkConfigured: true,
    dbConfigured: true,
  });
  const res = await route.GET();
  assert.equal(res.status, 401);
});

test("GET /api/mobile/study-notes returns 503 when services are unconfigured", async () => {
  const route = await loadMobileRoute("app/api/mobile/study-notes/route.ts", {
    userId: null,
    clerkConfigured: false,
    dbConfigured: false,
  });
  const res = await route.GET();
  assert.equal(res.status, 503);
});

for (const path of ["courses/[slug]", "revision/[slug]", "listening", "placement"]) {
  test(`Signed-out learners cannot fetch mobile ${path} content`, async () => {
    const route = await loadMobileRoute(`app/api/mobile/${path}/route.ts`, {
      clerkConfigured: true, dbConfigured: true,
    });
    const res = await route.GET(new Request("https://example.test"), {
      params: Promise.resolve({ slug: "hsk1-first-connections" }),
    });
    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), { error: "Sign in required." });
  });
}

test("authenticated mobile listening provides playable episode and line media with inspectable vocabulary", async () => {
  let catalog = bundledCourseCatalog;
  const route = await loadMobileRoute("app/api/mobile/listening/route.ts", {
    clerkConfigured: true, dbConfigured: true, userId: "learner", listeningCatalog: () => catalog,
  });
  const res = await route.GET();
  assert.equal(res.status, 200);
  const { episodes } = await res.json() as {
    episodes: Array<{ id: string; lessonLabel: string; audioUrl: string; contentVersion: string; transcript: Array<{
      zh: string; audioUrl: string; ruby: Array<{ char: string; pinyin: string | null; tone: number | null }>; tokens: Array<{ text: string; word?: { meaning: string } }>;
    }> }>;
  };
  const episode = episodes.find(({ id }) => id === "hsk1-cafe");
  assert.ok(episode?.contentVersion);
  assert.match(episode.audioUrl, /^https:\/\//);
  for (const line of episode.transcript) {
    assert.match(line.audioUrl, /^https:\/\//);
    assert.equal(line.tokens.map(({ text }) => text).join(""), line.zh);
    assert.equal(line.ruby.map(({ char }) => char).join(""), line.zh);
  }
  assert.ok(episode.transcript.some((line) => line.ruby.some(({ pinyin, tone }) => pinyin && tone && tone >= 1 && tone <= 5)));
  assert.ok(episode.transcript.some((line) => line.tokens.some((token) => token.word?.meaning)));

  assert.match(episode.lessonLabel, /^Lesson /);
  assert.ok(episode.transcript.some((line) => line.tokens.some((token) => token.text === "茶" && token.word)));
  catalog = buildPublishedCourseCatalog([], ["hsk1-cafe-and-numbers"]);
  const updated = await (await route.GET()).json() as { episodes: typeof episodes };
  const withdrawn = updated.episodes.find(({ id }) => id === episode.id);
  assert.equal(withdrawn?.lessonLabel, "Everyday conversations");
  assert.equal(withdrawn?.audioUrl, episode.audioUrl);
  // Common words like 我 are always available. 茶 is provided by this lesson.
  assert.ok(withdrawn?.transcript.every((line) => line.tokens.every((token) => token.text !== "茶" || !token.word)));
});
