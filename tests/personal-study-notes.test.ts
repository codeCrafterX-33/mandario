import assert from "node:assert/strict";
import { test } from "node:test";
import path from "node:path";
import esmock from "esmock";
import { parsePersonalNote, noteRevision } from "../lib/personal-study-note";

const draft = { id: "note-1", title: " My first note ", content: " Remember the tones. ", lessonSlug: "your-first-hello" };
test("personal notes validate limits, lesson references, and revisions", () => {
  assert.equal(parsePersonalNote(draft).title, "My first note");
  assert.equal(parsePersonalNote({ ...draft, lessonSlug: "" }).lessonSlug, null);
  for (const bad of [null, { ...draft, title: " " }, { ...draft, title: "a".repeat(121) }, { ...draft, content: "a".repeat(10001) }, { ...draft, lessonSlug: "missing" }, { ...draft, id: "../bad" }]) assert.throws(() => parsePersonalNote(bad));
  for (const bad of [-1, 1.2, "0", undefined, Infinity]) assert.throws(() => noteRevision(bad));
});
async function load(userId: string | null = "learner-a", allowed = true) {
  const rows = new Map<string, Record<string, unknown>>();
  const writes: unknown[] = [];
  const root = process.cwd();
  const route = await esmock.strict(path.join(root, "app/api/study-notes/route.ts"), {
    [path.join(root, "lib/clerk-user-sync.ts")]: { syncCurrentClerkUser: async () => userId },
    [path.join(root, "lib/course-membership.ts")]: { canAccessLearningLibrary: async () => allowed },
    [path.join(root, "lib/env-flags.ts")]: { isClerkConfigured: () => true, isDatabaseConfigured: () => true },
    [path.join(root, "lib/prismadb.ts")]: { prismadb: { personalStudyNote: {
      upsert: async ({ where, create }: { where: { id: string }; create: Record<string, unknown> }) => { writes.push(create); if (!rows.has(where.id)) rows.set(where.id, { ...create, revision: 0 }); return rows.get(where.id); },
      updateMany: async ({ where, data }: { where: { id: string; userId: string; revision: number }; data: Record<string, unknown> }) => {
        writes.push(where); const row = rows.get(where.id); if (!row || row.userId !== where.userId || row.revision !== where.revision) return { count: 0 };
        rows.set(where.id, { ...row, ...data, revision: where.revision + 1 }); return { count: 1 };
      },
      deleteMany: async ({ where }: { where: { id: string; userId: string; revision: number } }) => {
        writes.push(where); const row = rows.get(where.id); if (!row || row.userId !== where.userId || row.revision !== where.revision) return { count: 0 }; rows.delete(where.id); return { count: 1 };
      },
    } } },
  });
  const request = (method: string, body: unknown, origin = "https://mandario.test") => new Request("https://mandario.test/api/study-notes", { method, headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) });
  return { route, rows, writes, request };
}
test("notes reject anonymous, unauthorized, foreign-origin, and invalid writes", async () => {
  for (const [user, allowed, status] of [[null, true, 401], ["learner-a", false, 403]] as const) {
    const h = await load(user, allowed); assert.equal((await h.route.POST(h.request("POST", draft))).status, status); assert.equal(h.writes.length, 0);
  }
  const h = await load();
  assert.equal((await h.route.POST(h.request("POST", draft, "https://evil.test"))).status, 403);
  assert.equal((await h.route.POST(h.request("POST", { ...draft, content: "" }))).status, 400);
  assert.equal(h.writes.length, 0);
});
test("notes isolate ownership and reject stale edits and deletes", async () => {
  const h = await load();
  assert.equal((await h.route.POST(h.request("POST", { ...draft, userId: "learner-b" }))).status, 200);
  assert.equal(h.rows.get(draft.id)?.userId, "learner-a");
  assert.equal((await h.route.POST(h.request("POST", draft))).status, 200);
  assert.equal(h.rows.size, 1);
  assert.equal((await h.route.POST(h.request("POST", { ...draft, content: "New draft" }))).status, 409);
  assert.equal((await h.route.PATCH(h.request("PATCH", { ...draft, content: "Updated", revision: 0 }))).status, 200);
  assert.equal((await h.route.PATCH(h.request("PATCH", { ...draft, content: "Stale", revision: 0 }))).status, 409);
  assert.equal((await h.route.DELETE(h.request("DELETE", { id: draft.id, revision: 0 }))).status, 409);
  h.rows.set("other", { id: "other", userId: "learner-b", revision: 0, title: "Private", content: "Secret", lessonSlug: null });
  assert.equal((await h.route.PATCH(h.request("PATCH", { ...draft, id: "other", revision: 0 }))).status, 409);
  assert.equal((await h.route.DELETE(h.request("DELETE", { id: "other", revision: 0 }))).status, 409);
  assert.equal(h.rows.get("other")?.content, "Secret");
  assert.equal((await h.route.DELETE(h.request("DELETE", { id: draft.id, revision: 1 }))).status, 200);
});
