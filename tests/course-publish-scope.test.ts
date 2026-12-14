import assert from "node:assert/strict";
import { test } from "node:test";
import path from "node:path";
import esmock from "esmock";

const unitCounts = {
  "hsk-1": 3, "hsk-2": 3, "hsk-3": 3, "hsk-4": 5, "hsk-5": 9, "hsk-6": 10, "elementary-1": 6,
};
for (const [track, unitCount] of Object.entries(unitCounts)) {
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
  const questionIds: string[] = [];
  const cleanedExams: string[] = [];
  let disconnected!: () => void;
  const done = new Promise<void>(resolve => { disconnected = resolve; });
  process.argv = [originalArgv[0], "publish-course-content-db.ts", `--track=${track}`];
  try {
    await esmock.strict(path.join(root, "scripts/publish-course-content-db.ts"), {
      dotenv: { config: () => ({}) },
      "node:fs": { readFileSync: (filename: string) => {
        manifests.push(filename);
        return JSON.stringify({ "female:你好": `https://res.cloudinary.com/test/video/upload/mandario/course-audio/${track}/hello.mp3` });
      } },
      [path.join(root, "scripts/generate-hsk-course-audio.mjs")]: {
        collectTrackClips: () => [{ role: "female", text: "你好" }],
      },
      [path.join(root, "lib/chinese-course.ts")]: {
        allCourseLessons: Object.keys(unitCounts).map(trackId => ({
          slug: `${trackId}-hello`, trackId, words: [], steps: [],
        })),
        courseTracks: Object.fromEntries(Object.keys(unitCounts).map(id => [id, { units: [], lessons: [] }])),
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
          upsert: async ({ create, update }: { create: { id: string }; update: unknown }) => {
            const { id, ...data } = create;
            assert.deepEqual(update, data);
            assert.doesNotMatch(JSON.stringify(data), /sourceLessonSlug|audioText/);
            questionIds.push(id);
          },
          deleteMany: async ({ where }: { where: { examId: string; id: { notIn: string[] } } }) => {
            cleanedExams.push(where.examId);
            assert.deepEqual(where.id.notIn, questionIds.slice(-12));
          },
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
    const category = track === "elementary-1" ? "elementary-comprehensive-i"
      : ["hsk-5", "hsk-6"].includes(track) ? "hsk-5-6"
      : ["hsk-3", "hsk-4"].includes(track) ? "hsk-3-4" : "hsk-1-2";
    assert.deepEqual(categorySlugs, unitCount ? [category] : []);
    assert.deepEqual(syncedCheckpointSlugs, Array.from({ length: unitCount }, (_, i) => `${track}-unit-${i + 1}-checkpoint`));
    assert.deepEqual(cleanedExams, syncedCheckpointSlugs.map(slug => `exam-${slug}`));
    assert.equal(questionIds.length, unitCount * 12);
    assert.equal(new Set(questionIds).size, questionIds.length);
  } finally {
    process.argv = originalArgv;
  }
});

}

for (const [track, category] of [["hsk-6", "hsk-5-6"], ["elementary-1", "elementary-comprehensive-i"]] as const) {
test(`${track} new-checkpoints-only bypasses all course syncs, never rewrites an existing quiz, and uses nested inserts`, async () => {
  const originalArgv = process.argv;
  const db = new Set([`${track}-unit-4-checkpoint`]);
  const inserted: string[] = [];
  try {
    process.argv = [originalArgv[0], "publish-course-content-db.ts", "--new-checkpoints-only", `--track=${track}`];
    const done = Promise.withResolvers<void>();
    await esmock.strict(path.resolve("scripts/publish-course-content-db.ts"), {
      dotenv: { config: () => ({}) },
      "node:fs": { readFileSync: () => assert.fail("no audio or lesson sync") },
      [path.resolve("lib/prismadb.ts")]: { prismadb: {
        exam: {
          findUnique: async ({ where }: { where: { slug: string } }) => db.has(where.slug) ? { id: "existing" } : null,
          create: async ({ data }: { data: { slug: string; category: { connectOrCreate: { where: { slug: string } } }; questions: { create: { id: string }[] } } }) => {
            assert.ok(!db.has(data.slug));
            assert.equal(data.category.connectOrCreate.where.slug, category);
            assert.equal(data.questions.create.length, 12);
            assert.equal(data.questions.create[0].id, `${data.slug}:q01`);
            assert.equal(data.questions.create[11].id, `${data.slug}:q12`);
            assert.doesNotMatch(JSON.stringify(data.questions.create), /sourceLessonSlug|audioText/);
            db.add(data.slug);
            inserted.push(data.slug);
          },
        },
        $disconnect: () => done.resolve(),
      } },
    });
    await done.promise;
    assert.deepEqual(inserted, Array.from({ length: unitCounts[track] }, (_, i) => i + 1)
      .filter(unit => unit !== 4).map(unit => `${track}-unit-${unit}-checkpoint`));
  } finally {
    process.argv = originalArgv;
  }
});
}
