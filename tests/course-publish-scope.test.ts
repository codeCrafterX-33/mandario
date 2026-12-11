import assert from "node:assert/strict";
import { test } from "node:test";
import path from "node:path";
import esmock from "esmock";

for (const track of ["hsk-1", "hsk-2", "hsk-3", "elementary-1"]) {
test(`${track} publishing reads and mutates only the requested track`, async () => {
  const root = process.cwd();
  const originalArgv = process.argv;
  const manifests: string[] = [];
  const lessonTracks: string[] = [];
  const audioTracks: string[] = [];
  const cleanupTracks: string[] = [];
  const vocabArchiveTracks: string[] = [];
  const syncedCheckpointSlugs: string[] = [];
  const categorySlugs: string[] = [];
  let disconnected!: () => void;
  const done = new Promise<void>(resolve => { disconnected = resolve; });
  process.argv = [originalArgv[0], "publish-course-content-db.ts", `--track=${track}`];
  try {
    await esmock.strict(path.join(root, "scripts/publish-course-content-db.ts"), {
      dotenv: { config: () => ({}) },
      "node:fs": { readFileSync: (filename: string) => {
        manifests.push(filename);
        return JSON.stringify({ "female:你好": "https://example.com/hello.mp3" });
      } },
      [path.join(root, "lib/chinese-course.ts")]: {
        allCourseLessons: [
          { slug: "elementary-hello", trackId: "elementary-1", words: [], steps: [] },
          { slug: "hsk-hello", trackId: "hsk-1", words: [], steps: [] },
          { slug: "hsk2-hello", trackId: "hsk-2", words: [], steps: [] },
          { slug: "hsk3-hello", trackId: "hsk-3", words: [], steps: [] },
        ],
        courseTracks: {
          "hsk-1": { units: [], lessons: [] },
          "hsk-2": { units: [], lessons: [] },
          "hsk-3": { units: [], lessons: [] },
          "elementary-1": { units: [], lessons: [] },
        },
      },
      [path.join(root, "lib/prismadb.ts")]: { prismadb: {
        $transaction: async (work: (tx: unknown) => Promise<unknown>) => work({
          $queryRaw: async () => [],
          courseLesson: {
            findUnique: async () => null,
            upsert: async ({ create }: { create: { trackId: string } }) => { lessonTracks.push(create.trackId); },
          },
          courseLessonRevision: {
            findFirst: async ({ where }: { where: { kind: string } }) => {
              assert.equal(where.kind, "withdraw");
              return null;
            },
          },
        }),
        courseLesson: {
          groupBy: async () => [],
        },
        courseAudio: {
          deleteMany: async ({ where }: { where: { trackId: string } }) => { cleanupTracks.push(where.trackId); },
          groupBy: async () => [],
        },
        vocabularyItem: {
          deleteMany: async () => { assert.fail("The importer must not delete old vocabulary"); },
          updateMany: async ({ where, data }: {
            where: { trackId: string; archivedAt: null };
            data: { archivedAt: Date };
          }) => {
            assert.equal(where.archivedAt, null);
            assert.ok(data.archivedAt instanceof Date);
            vocabArchiveTracks.push(where.trackId);
            return { count: 0 };
          },
          groupBy: async () => [],
        },
        examCategory: {
          upsert: async ({ where }: { where: { slug: string } }) => { categorySlugs.push(where.slug); return { id: `cat-${where.slug}` }; },
        },
        exam: {
          upsert: async ({ where }: { where: { slug: string } }) => {
            syncedCheckpointSlugs.push(where.slug);
            return { id: `exam-${where.slug}` };
          },
        },
        question: {
          upsert: async () => ({}),
          deleteMany: async () => ({}),
        },
        $executeRaw: async (strings: TemplateStringsArray, _first: unknown, second: unknown) => {
          if (strings.join("").includes('"course_audio"') && Array.isArray(second)) {
            audioTracks.push(...(second as string[]));
          }
        },
        $disconnect: async () => { disconnected(); },
      } },
    });
    await done;
    assert.deepEqual(manifests, [`content/course/${track}/audio-manifest.json`]);
    assert.deepEqual(lessonTracks, [track]);
    assert.deepEqual(audioTracks, [track]);
    assert.deepEqual(cleanupTracks, [track]);
    assert.deepEqual(vocabArchiveTracks, [track]);
    assert.deepEqual(categorySlugs, track === "hsk-3" ? ["hsk-3-4"] : track.startsWith("hsk-") ? ["hsk-1-2"] : []);
    assert.ok(syncedCheckpointSlugs.every(slug => slug.startsWith(`${track}-unit-`)));
    assert.equal(syncedCheckpointSlugs.length, track.startsWith("hsk-") ? 3 : 0);
  } finally {
    process.argv = originalArgv;
  }
});

}
