import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "node:path";
import esmock from "esmock";
import { allCourseLessons } from "../lib/chinese-course";
import { parseLessonEditorAction } from "../lib/course-lesson-editor-contract";

const lesson = allCourseLessons[0];
const save = { action: "save", expectedVersion: 0, slug: lesson.slug, lesson };
test("only explicit, version-checked editorial commands are accepted", () => {
  assert.deepEqual(parseLessonEditorAction(save), save);
  assert.deepEqual(parseLessonEditorAction({ action: "restore", expectedVersion: 1, version: 0, slug: lesson.slug }), { action: "restore", expectedVersion: 1, version: 0, slug: lesson.slug });
  for (const raw of [null, [], {}, { ...save, slug: "Not a slug" }, { ...save, expectedVersion: "0" }, { ...save, expectedVersion: -1 }, { ...save, publish: true }, { ...save, action: "publish" }, { action: "publish", slug: lesson.slug, expectedVersion: 0, version: 0 }]) {
    assert.throws(() => parseLessonEditorAction(raw));
  }
});

async function routeFor(userId: string | null, admin: boolean) {
  const calls: string[] = [];
  const route = await esmock.strict(resolve("app/api/admin/course-lessons/route.ts"), {
    "@clerk/nextjs/server": { auth: async () => ({ userId }) },
    [resolve("lib/admin-auth.ts")]: { isCurrentUserAdmin: async () => admin },
    [resolve("lib/env-flags.ts")]: { isClerkConfigured: () => true, isDatabaseConfigured: () => true },
    [resolve("lib/prismadb.ts")]: { prismadb: {} },
    [resolve("lib/audit-log.ts")]: { AuditSource: { ADMIN: "ADMIN" }, AuditOutcome: { SUCCESS: "SUCCESS" }, getAuditRequestContext: () => ({}), writeAuditLog: async () => {} },
    [resolve("lib/course-lesson-editor-store.ts")]: {
      listEditorLessons: async () => { calls.push("index"); return []; },
      getEditorLesson: async () => { calls.push("detail"); return {}; },
      applyEditorAction: async () => { calls.push("mutate"); return {}; },
    },
  });
  return { route, calls };
}
function request(body?: string, extras: Record<string, string> = {}) {
  return new Request("https://test.invalid/api/admin/course-lessons", body ? { method:"POST", body, headers:{ "content-type":"application/json", ...extras } } : {});
}
test("lesson editor refuses anonymous and learner reads and writes", async () => {
  for (const [userId, admin, status] of [[null, false, 401], ["student", false, 403]] as const) {
    const { route, calls } = await routeFor(userId, admin);
    assert.equal((await route.GET(request())).status, status);
    assert.equal((await route.POST(request(JSON.stringify(save)))).status, status);
    assert.deepEqual(calls, []);
  }
});
test("editor rejects cross-origin, unbounded, malformed and non-JSON writes before accessing storage", async () => {
  const { route, calls } = await routeFor("admin", true);
  assert.equal((await route.POST(request(JSON.stringify(save), { origin:"https://unrelated.invalid" }))).status, 403);
  assert.equal((await route.POST(request(JSON.stringify(save), { "content-type":"text/plain" }))).status, 415);
  assert.equal((await route.POST(request("not-json"))).status, 400);
  assert.equal((await route.POST(request(JSON.stringify("x".repeat(300_000))))).status, 413);
  assert.deepEqual(calls, []);
  const res = await route.GET(request());
  assert.equal(res.status, 200); assert.match(res.headers.get("cache-control")!, /no-store/);
  assert.deepEqual(await res.json(), { lessons: [] });
  assert.equal((await route.POST(request(JSON.stringify(save)))).status, 200);
  assert.deepEqual(calls, ["index", "mutate"]);
});

test('withdrawal requires an explicit positive live revision and an expected head revision', () => {
  const command = {action:'withdraw', slug:'my-new-lesson', version:2, expectedVersion:3};
  assert.deepEqual(parseLessonEditorAction(command), command);
  for (const patch of [{version:0},{version:null},{expectedVersion:null}]) {
    assert.throws(() => parseLessonEditorAction({...command,...patch}));
  }
});
test("an editor worksheet opened by a different account is not published under a changed session", async () => {
  const {route,calls}=await routeFor("new-admin",true);
  assert.equal((await route.POST(request(JSON.stringify(save),{"x-mandario-editor-account":"earlier-admin"}))).status,412);
  assert.deepEqual(calls,[]);
});
