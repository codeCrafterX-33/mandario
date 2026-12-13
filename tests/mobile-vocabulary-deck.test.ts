import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import esmock from "esmock";
import { buildCourseVocabularyEntries } from "../lib/course-vocabulary";

const sample = buildCourseVocabularyEntries("hsk-2");
const yijing = sample.filter(word => word.hanzi === "已经");
const other = sample.find(word => word.hanzi !== "已经")!;
const archived = { ...other, id: "archived", hanzi: "退", archivedAt: new Date(0) };
const dates = new Date(1000);
const progress = [
  { vocabularyId: yijing[1].id, masteryLevel: 0, nextReviewAt: dates },
  { vocabularyId: archived.id, masteryLevel: 5, nextReviewAt: dates },
];
const items = [...yijing, other].map(w => ({ ...w, archivedAt: null as Date | null })).concat([archived]);
const file = (p: string) => path.join(process.cwd(), p);

async function deck() {
  const api = file("lib/mobile-api.ts");
  const mocks = {
    "server-only": {},
    [file("lib/env-flags.ts")]: { isClerkConfigured: () => true, isDatabaseConfigured: () => true },
    [file("lib/clerk-user-sync.ts")]: { syncCurrentClerkUser: async () => "learner" },
    [file("lib/course-membership.ts")]: { canAccessLearningLibrary: async () => true },
    [file("lib/prismadb.ts")]: { prismadb: {
      vocabularyItem: { findMany: async ({where}: { where: { archivedAt?: null }}) =>
        items.filter(w => where.archivedAt !== null || w.archivedAt === null) },
      vocabularyProgress: { findMany: async ({where}: { where: { userId: string } }) => {
        assert.equal(where.userId, "learner");
        return progress;
      } },
      savedCourseWord: { findMany: async () => [{ hanzi: "已经", pinyin: "yǐjīng", meaning: "already" }] },
    } },
  };
  const route = await esmock.strict(file("app/api/mobile/vocabulary/route.ts"), {
    ...mocks, [api]: await esmock.strict(api, mocks),
  });
  return async (q: string) => {
    const res = await route.GET(new Request("https://example.test/api/mobile/vocabulary?" + q));
    assert.equal(res.status, 200);
    return res.json();
  };
}
type Card = { id: string; archived?: boolean };
const ids = (data: { items: Card[] }) => data.items.map(w => w.id);
test("level decks retain zero-mastery practice on the correct lesson ID and expose matching lesson options", async () => {
  const get = await deck();
  const all = await get("level=2");
  assert.deepEqual(ids(all), [yijing[1].id, other.id]);
  assert.equal(all.decks[0].slug, yijing[0].lessonSlug);
  assert.deepEqual(ids(await get("level=2&new=1")), [other.id]);
  assert.deepEqual(ids(await get("saved=1")), [yijing[1].id]);
  assert.deepEqual(ids(await get("track=hsk-2&lesson=6")), [yijing[1].id]);
  assert.deepEqual(ids(await get("track=hsk-2&lesson=1&new=1")), [other.id, yijing[0].id]);
  assert.deepEqual(ids(await get("level=1&track=hsk-2&lesson=6")), [yijing[1].id]);
});
test("history keeps retired and zero-mastery words but no retired word is reviewable", async () => {
  const get = await deck();
  const history = await get("history=1");
  assert.deepEqual(ids(history), [yijing[1].id, archived.id]);
  assert.equal(history.items[1].archived, true);
  assert.deepEqual(ids(await get("due=1")), [yijing[1].id]);
  assert.deepEqual(ids(await get("bank=1")), []);
  assert.equal((await get("bank=1")).savedWords.length, 1);
});
