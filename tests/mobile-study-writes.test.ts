import assert from "node:assert/strict";
import { test } from "node:test";
import path from "node:path";
import esmock from "esmock";

const file = (name: string) => path.resolve(process.cwd(), name);

async function studyRoute(route: string, prismadb: unknown) {
  const mobileApi = file("lib/mobile-api.ts");
  const mocks = {
    "server-only": {},
    [file("lib/env-flags.ts")]: { isClerkConfigured: () => true, isDatabaseConfigured: () => true },
    [file("lib/clerk-user-sync.ts")]: { syncCurrentClerkUser: async () => "learner" },
    [file("lib/course-membership.ts")]: { canAccessLearningLibrary: async () => true },
    [file("lib/prismadb.ts")]: { prismadb },
  };
  return esmock.strict(file(`app/api/mobile/${route}/route.ts`), {
    ...mocks, [mobileApi]: await esmock.strict(mobileApi, mocks),
  });
}

const request = (method: string, payload: unknown) => new Request("https://example.test", {
  method, body: JSON.stringify(payload), headers: { "Content-Type": "application/json" },
});

test("mobile goal accepts a missing, null or empty date without accepting invalid dates", async () => {
  const writes: Array<Date | null> = [];
  const goal = await studyRoute("profile/goal", {
    learningGoal: { upsert: async ({ update }: { update: { targetDate: Date | null } }) => writes.push(update.targetDate) },
  });
  const save = (targetDate: unknown) => goal.PUT(request("PUT", { trackId: "hsk-2", targetDate }));
  for (const date of [null, undefined, ""]) {
    const response = await save(date);
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).learningGoal, { trackId: "hsk-2", targetDate: null });
  }
  assert.equal((await save("2028-02-29")).status, 200);
  for (const invalid of [0, false, [], {}, "2027-02-29", "tomorrow"]) {
    assert.equal((await save(invalid)).status, 400);
  }
  assert.deepEqual(writes, [null, null, null, new Date("2028-02-29T00:00:00Z")]);
});

test("Quick Review only reports a save for the first claim of a due word", async () => {
  let claimed = false;
  let reviews = 0;
  const tx = {
    vocabularyProgress: {
      updateMany: async () => {
        if (claimed) return { count: 0 };
        claimed = true;
        return { count: 1 };
      },
    },
    $queryRaw: async () => { reviews++; return [{ masteryLevel: 1 }]; },
  };
  const quick = await studyRoute("quick-review", {
    vocabularyProgress: { findUnique: async () => ({ vocabulary: { english: "hello" } }) },
    $transaction: (run: (db: typeof tx) => unknown) => run(tx),
  });
  const answer = () => quick.POST(request("POST", {
    id: "review-word", selected: "hello", dueAt: "2025-01-01T00:00:00.000Z",
  }));
  assert.deepEqual(await (await answer()).json(), { saved: true, correct: true });
  assert.deepEqual(await (await answer()).json(), { saved: false, reason: "stale" });
  assert.equal(reviews, 1);
});

test("mobile Quick Review only queries the chosen track; an HSK2 starter never falls back to Elementary", async () => {
  const scopes: unknown[] = [];
  const quick = await studyRoute("quick-review", {
    $queryRaw: async () => [],
    courseLessonProgress: { findMany: async ({ where }: { where: { lessonSlug: { in: string[] } } }) => {
      assert.ok(where.lessonSlug.in.length > 0);
      assert.ok(where.lessonSlug.in.every(slug => slug.startsWith("hsk2-")));
      return [];
    } },
    vocabularyProgress: { findMany: async ({ where, take }: { where: { vocabulary: unknown }; take: number }) => {
      assert.equal(take, 3);
      scopes.push(where.vocabulary);
      return [];
    } },
  });
  const response = await quick.GET(new Request("https://example.test/api/mobile/quick-review?track=hsk-2"));
  assert.equal(response.status, 200);
  assert.deepEqual(scopes, [{ archivedAt: null, trackId: { in: ["hsk-2"] } }]);
  const data = await response.json();
  assert.match(data.lessonSlug, /^hsk2-/);
  assert.ok(data.items.length > 0);
  assert.ok(data.items.some((item: { kind: string; pinyin?: string }) => item.kind === "Lesson vocabulary" && item.pinyin));
});

test("Quick Review takes a due reading from its exact vocabulary record and never supplies a completed grammar reading", async () => {
  const quick = await studyRoute("quick-review", {
    $queryRaw: async () => [],
    courseLessonProgress: { findMany: async () => [] },
    vocabularyProgress: { findMany: async ({ select }: { select: { vocabulary: { select: { pinyin: boolean } } } }) => {
      assert.equal(select.vocabulary.select.pinyin, true);
      return [{ nextReviewAt: new Date("2026-01-01T00:00:00Z"), vocabulary: {
        id: "return-word", hanzi: "还", pinyin: "huán", english: "to return", hskLevel: 2,
      } }];
    } },
  });
  const response = await quick.GET(new Request("https://example.test/api/mobile/quick-review?track=hsk-2"));
  assert.equal(response.status, 200);
  const { items } = await response.json();
  assert.equal(items[0].sentence, "还");
  assert.equal(items[0].pinyin, "huán");
  assert.equal(items[1].kind, "Grammar");
  assert.match(items[1].sentence, /＿＿/);
  assert.ok(!("pinyin" in items[1]));
});
