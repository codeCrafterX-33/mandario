import assert from "node:assert/strict";
import test from "node:test";
import { courseChooserTracks, courseLibraryDestination, buildHskVolumes, bookshelfParent, studyDestination, shelfResume, shelfLastStudied } from "../src/features/learn/courseRoutes.ts";

test("Learn matches the web order and sends HSK to a level picker, not a default volume", () => {
  assert.deepEqual(courseChooserTracks, ["elementary-1", "hsk"]);
  assert.equal(courseLibraryDestination(undefined, undefined), undefined);
  assert.equal(courseLibraryDestination("unknown", "2"), undefined);
  assert.equal(courseLibraryDestination(["hsk-1", "hsk-2"], undefined), undefined);
  assert.equal(courseLibraryDestination("hsk", "2"), "/learn/levels");
  assert.deepEqual(courseLibraryDestination("elementary-1", undefined), {
    pathname: "/learn/books", params: { track: "elementary-1" },
  });
  assert.deepEqual(courseLibraryDestination("hsk-6", "3"), {
    pathname: "/learn/books", params: { track: "hsk-6", unit: "3" },
  });
  assert.equal(bookshelfParent("hsk-6"), "/learn/levels");
  assert.equal(bookshelfParent("elementary-1"), "/(tabs)/learn");
});

test("HSK level books stay in syllabus order and never link or fall back to the wrong track", () => {
  const volumes = buildHskVolumes([
    { id: "hsk-6", lessonCount: 1, totalLessons: 12 },
    { id: "elementary-1", lessonCount: 30 },
    { id: "hsk-2", lessonCount: 12 },
    { id: "hsk-3", lessonCount: 0, totalLessons: 12 },
  ]);
  assert.deepEqual(volumes.map(({ slug }) => slug), ["hsk-1", "hsk-2", "hsk-3", "hsk-4", "hsk-5", "hsk-6"]);
  assert.deepEqual(volumes[1].volume, { ready: 12, total: 12 });
  assert.deepEqual(volumes[2].volume, { ready: 0, total: 12 });
  assert.deepEqual(volumes[4].volume, { ready: undefined, total: undefined });
  assert.deepEqual(volumes[5].volume, { ready: 1, total: 12 });
});

test("Learn translates only known server recommendations into native routes", () => {
  assert.deepEqual(studyDestination("/learn/hsk2-friends?activity=hsk2-l8-words"), {
    pathname: "/learn/[slug]", params: { slug: "hsk2-friends", activity: "hsk2-l8-words" },
  });
  assert.deepEqual(studyDestination("/learn/hsk/listening?track=hsk-3&episode=4"), {
    pathname: "/learn/hsk/listening", params: { track: "hsk-3", episode: "4" },
  });
  assert.deepEqual(studyDestination("/vocabulary?due=1&track=hsk-2"), {
    pathname: "/(tabs)/vocabulary", params: { due: "1", track: "hsk-2" },
  });
  assert.deepEqual(studyDestination("/vocabulary?due=1"), {
    pathname: "/(tabs)/vocabulary", params: { due: "1" },
  });
  for (const path of [undefined, "https://bad.test/learn/a", "//bad.test", "/sign-in", "/learn/../bad",
    "/learn/levels", "/learn/foo?activity=%2Fbad", "/learn/foo?redirect=https://bad.test",
    "/learn/hsk/listening?track=hsk-8", "/vocabulary?due=1&track=bad"]) {
    assert.equal(studyDestination(path), undefined);
  }
});

test("course resume uses the recommended lesson even when the primary action is a due review", () => {
  const tracks = [{ id: "hsk-2", lessons: [{ slug: "first" }, { slug: "next" }] }];
  const overview = { courseAction: { href: "/learn/next?activity=tones" }, nextAction: { href: "/vocabulary?due=1&track=hsk-2" } };
  assert.deepEqual(shelfResume(overview, tracks, "hsk"), { track: "hsk-2", slug: "next", activity: "tones" });
  assert.equal(shelfResume(overview, tracks, "hsk-3"), undefined);
  assert.equal(shelfResume(overview, [], "hsk"), undefined);
  assert.deepEqual(shelfResume({ nextAction: { href: "/learn/first" } }, tracks, "hsk-2"), { track: "hsk-2", slug: "first" });
});

test("shelf history is scoped, ignores recommendations and never guesses the prior lesson", () => {
  const tracks = [
    { id: "hsk-2", lessons: [{ slug: "first" }, { slug: "next" }] },
    { id: "elementary-1", lessons: [{ slug: "hello" }] },
  ];
  const legacy = { authenticated: true, nextAction: { href: "/learn/next?activity=tones", action: "Continue lesson" } };
  const seen = (changes, scope = "hsk-2") => shelfLastStudied({ ...legacy, ...changes }, tracks, scope);
  assert.deepEqual(seen({}), { track: "hsk-2", slug: "next" });
  assert.deepEqual(seen({ lastLessonSlug: "first" }), { track: "hsk-2", slug: "first" });
  assert.deepEqual(seen({ lastLessonSlug: "hello" }, "elementary-1"), { track: "elementary-1", slug: "hello" });
  for (const changes of [{ authenticated: false }, { previewMode: true }, { lastLessonSlug: null },
    { lastLessonSlug: "retired" }, { lastLessonSlug: "hello" }]) assert.equal(seen(changes, "hsk"), undefined);
  const withAction = action => ({ courseAction: { action, href: "/learn/next" } });
  assert.deepEqual(seen(withAction("Review lesson")), { track: "hsk-2", slug: "next" });
  assert.deepEqual(seen(withAction("Start next lesson")), { track: "hsk-2" });
  assert.equal(seen(withAction("Start lesson")), undefined);
  assert.equal(seen(withAction("Other action")), undefined);
  assert.equal(seen({}, "hsk-1"), undefined);
});
