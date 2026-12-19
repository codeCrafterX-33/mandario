/**
 * Idempotently sync course lessons and
 * course audio manifests to Neon Postgres (`course_lessons` & `course_audio`).
 *
 * Usage:
 *   npm run course:publish-db
 *   npm run course:publish-db -- --new-checkpoints-only --track=hsk-4
 *   npm run course:publish-db -- --new-checkpoints-only --track=elementary-1
 */

import { config } from 'dotenv';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { allCourseLessons, type CourseTrackId } from '../lib/chinese-course';
import { courseTrackIds, isCourseTrackId } from '../lib/chinese-course-types';
import { archiveRetiredCourseWords } from '../lib/admin-vocabulary-retention';
import { buildCourseVocabularyEntries } from '../lib/course-vocabulary';
import { syncUnitCheckpoints } from '../lib/publish-unit-checkpoints';
import { importBundledCourseLesson } from '../lib/import-course-lesson';
import { prismadb } from '../lib/prismadb';
import { collectTrackClips } from './generate-hsk-course-audio.mjs';

config({ path: ['.env.local', '.env'], quiet: true });

const trackArg = process.argv.find((arg) => arg.startsWith('--track='))?.slice('--track='.length);
if (trackArg !== undefined && !isCourseTrackId(trackArg)) throw new Error('Unknown track');
const requestedTrack = trackArg ?? null;
const audioOnly = process.argv.includes('--audio-only');
const selectedTexts = process.argv.filter((arg) => arg.startsWith('--text=')).map((arg) => arg.slice('--text='.length));
if (selectedTexts.length && !audioOnly) throw new Error('--text requires --audio-only');
const tracksToSync = requestedTrack ? [requestedTrack] : courseTrackIds;
const audioManifestPath = (trackId: CourseTrackId) => `content/course/${trackId}/audio-manifest.json`;

const lessonSlug = process.argv.find((arg) => arg.startsWith('--lesson='))?.slice('--lesson='.length);

async function syncLessons() {
  const lessonsToSync = requestedTrack
    ? allCourseLessons.filter((l) => (l.trackId ?? 'elementary-1') === requestedTrack)
    : allCourseLessons;

  const selected = lessonSlug ? lessonsToSync.filter(lesson => lesson.slug === lessonSlug) : lessonsToSync;
  if (lessonSlug && selected.length !== 1) throw new Error('Unknown lesson');
  for (const lesson of selected) {
    const imported = await importBundledCourseLesson(prismadb, lesson);
    if (!imported) console.log(`Skipped editor-published lesson: ${lesson.slug}`);
  }
}

async function syncAudio(manifests: ReadonlyMap<CourseTrackId, Record<string, string>>) {
  const CHUNK_SIZE = 250;

  for (const [trackId, manifest] of manifests) {
    const entries = Object.entries(manifest).filter(([key]) => !selectedTexts.length || selectedTexts.includes(key.slice(key.indexOf(':') + 1)));
    if (selectedTexts.some((text) => !entries.some(([key]) => key.slice(key.indexOf(':') + 1) === text))) {
      throw new Error(`Selected audio text missing from ${trackId}`);
    }

    for (let i = 0; i < entries.length; i += CHUNK_SIZE) {
      const chunk = entries.slice(i, i + CHUNK_SIZE);
      const ids = chunk.map(() => randomUUID());
      const trackIds = chunk.map(() => trackId);
      const cacheKeys = chunk.map(([cacheKey]) => cacheKey);
      const voices = chunk.map(([cacheKey]) => {
        const colonIdx = cacheKey.indexOf(':');
        return colonIdx >= 0 ? cacheKey.slice(0, colonIdx) : 'female';
      });
      const texts = chunk.map(([cacheKey]) => {
        const colonIdx = cacheKey.indexOf(':');
        return colonIdx >= 0 ? cacheKey.slice(colonIdx + 1) : cacheKey;
      });
      const audioUrls = chunk.map(([, audioUrl]) => audioUrl);

      await prismadb.$executeRaw`
        INSERT INTO "course_audio" ("id", "trackId", "cacheKey", "voice", "text", "audioUrl", "createdAt", "updatedAt")
        SELECT id, track_id, cache_key, voice, text_val, audio_url, NOW(), NOW()
        FROM UNNEST(
          ${ids}::text[],
          ${trackIds}::text[],
          ${cacheKeys}::text[],
          ${voices}::text[],
          ${texts}::text[],
          ${audioUrls}::text[]
        ) AS t(id, track_id, cache_key, voice, text_val, audio_url)
        ON CONFLICT ("trackId", "cacheKey")
        DO UPDATE SET
          "voice" = EXCLUDED."voice",
          "text" = EXCLUDED."text",
          "audioUrl" = EXCLUDED."audioUrl",
          "updatedAt" = NOW()
      `;
    }

    if (!selectedTexts.length) await prismadb.courseAudio.deleteMany({
      where: {
        trackId,
        cacheKey: { notIn: Object.keys(manifest) },
      },
    });
  }
}

async function syncVocabulary() {
  const entries = buildCourseVocabularyEntries(requestedTrack ?? undefined);
  const CHUNK_SIZE = 200;

  for (let i = 0; i < entries.length; i += CHUNK_SIZE) {
    const chunk = entries.slice(i, i + CHUNK_SIZE);
    const ids = chunk.map((e) => e.id);
    const hskLevels = chunk.map((e) => e.hskLevel);
    const hanzis = chunk.map((e) => e.hanzi);
    const pinyins = chunk.map((e) => e.pinyin);
    const englishes = chunk.map((e) => e.english);
    const partOfSpeeches = chunk.map((e) => e.partOfSpeech);
    const exampleHanzis = chunk.map((e) => e.exampleHanzi);
    const examplePinyins = chunk.map((e) => e.examplePinyin);
    const exampleEnglishes = chunk.map((e) => e.exampleEnglish);
    const audioUrls = chunk.map((e) => e.audioUrl);
    const trackIds = chunk.map((e) => e.trackId);
    const lessonNumbers = chunk.map((e) => e.lessonNumber);
    const lessonSlugs = chunk.map((e) => e.lessonSlug);
    const orderIndices = chunk.map((e) => e.orderIndex);

    await prismadb.$executeRaw`
      INSERT INTO "vocabulary_items" (
        "id", "hskLevel", "hanzi", "pinyin", "english", "partOfSpeech",
        "exampleHanzi", "examplePinyin", "exampleEnglish", "audioUrl",
        "trackId", "lessonNumber", "lessonSlug", "orderIndex",
        "createdAt", "updatedAt"
      )
      SELECT
        id, hsk_level, hanzi, pinyin, english, part_of_speech,
        example_hanzi, example_pinyin, example_english, audio_url,
        track_id, lesson_number, lesson_slug, order_index,
        NOW(), NOW()
      FROM UNNEST(
        ${ids}::text[],
        ${hskLevels}::int4[],
        ${hanzis}::text[],
        ${pinyins}::text[],
        ${englishes}::text[],
        ${partOfSpeeches}::text[],
        ${exampleHanzis}::text[],
        ${examplePinyins}::text[],
        ${exampleEnglishes}::text[],
        ${audioUrls}::text[],
        ${trackIds}::text[],
        ${lessonNumbers}::int4[],
        ${lessonSlugs}::text[],
        ${orderIndices}::int4[]
      ) AS t(
        id, hsk_level, hanzi, pinyin, english, part_of_speech,
        example_hanzi, example_pinyin, example_english, audio_url,
        track_id, lesson_number, lesson_slug, order_index
      )
      ON CONFLICT ("id")
      DO UPDATE SET
        "archivedAt" = NULL,
        "hskLevel" = EXCLUDED."hskLevel",
        "hanzi" = EXCLUDED."hanzi",
        "pinyin" = EXCLUDED."pinyin",
        "english" = EXCLUDED."english",
        "partOfSpeech" = EXCLUDED."partOfSpeech",
        "exampleHanzi" = EXCLUDED."exampleHanzi",
        "examplePinyin" = EXCLUDED."examplePinyin",
        "exampleEnglish" = EXCLUDED."exampleEnglish",
        "audioUrl" = EXCLUDED."audioUrl",
        "trackId" = EXCLUDED."trackId",
        "lessonNumber" = EXCLUDED."lessonNumber",
        "lessonSlug" = EXCLUDED."lessonSlug",
        "orderIndex" = EXCLUDED."orderIndex",
        "updatedAt" = NOW()
    `;
  }

  // Hide retired course words; a future re-import revives the same ID and history.
  for (const tid of tracksToSync) {
    const validIds = entries.filter((e) => e.trackId === tid).map((e) => e.id);
    await archiveRetiredCourseWords(prismadb, tid, validIds);
  }
}

async function main() {
  if (process.argv.includes('--new-checkpoints-only')) {
    if (!requestedTrack || !['elementary-1', 'hsk-4', 'hsk-5', 'hsk-6'].includes(requestedTrack) ||
        process.argv.slice(2).length !== 2) {
      throw new Error('--new-checkpoints-only requires exactly one --track=elementary-1, --track=hsk-4, --track=hsk-5 or --track=hsk-6');
    }
    const inserted = await syncUnitCheckpoints(prismadb, requestedTrack, 'insert-missing');
    console.log(JSON.stringify({ ok: true, requestedTrack, inserted }));
    return;
  }
  const manifests = new Map<CourseTrackId, Record<string, string>>();
  for (const trackId of tracksToSync) {
    const advanced = trackId === 'hsk-5' || trackId === 'hsk-6';
    if (lessonSlug && !advanced) continue;
    const manifest = JSON.parse(readFileSync(audioManifestPath(trackId), 'utf8')) as Record<string, string>;
    if (advanced) {
      const clips: { role: string; text: string }[] = collectTrackClips(trackId);
      const required = clips.filter(({ text }) => !selectedTexts.length || selectedTexts.includes(text));
      if (!required.length || required.some(({ role, text }) => {
        const url = manifest[`${role}:${text}`];
        const r2Track = url?.match(/^\/api\/audio\/vocabulary\?key=course%2F([\w-]+)%2F[a-f0-9]{64}\.mp3$/)?.[1];
        if (r2Track === trackId) return false;
        return !url?.startsWith('https://res.cloudinary.com/') || !url.includes('/video/upload/') ||
          !url.includes(`/mandario/course-audio/${trackId}/`);
      })) {
        throw new Error(`Publish all selected ${trackId} audio before syncing to Postgres.`);
      }
    }
    manifests.set(trackId, manifest);
  }
  if (audioOnly) {
    await syncAudio(manifests);
    console.log(JSON.stringify({ ok: true, audioOnly: true, requestedTrack, selectedTexts }));
    return;
  }
  await syncLessons();
  if (lessonSlug) return;
  await syncAudio(manifests);
  await syncVocabulary();
  const unitCheckpointsCount = await syncUnitCheckpoints(prismadb, requestedTrack, 'sync');

  const lessonsByTrack = await prismadb.courseLesson.groupBy({
    by: ['trackId'],
    _count: { _all: true },
    orderBy: { trackId: 'asc' },
  });

  const audioByTrack = await prismadb.courseAudio.groupBy({
    by: ['trackId'],
    _count: { _all: true },
    orderBy: { trackId: 'asc' },
  });

  const vocabularyByTrack = await prismadb.vocabularyItem.groupBy({
    by: ['trackId'],
    _count: { _all: true },
    orderBy: { trackId: 'asc' },
  });

  console.log(
    JSON.stringify({
      ok: true,
      unitCheckpointsCount,
      lessonsByTrack: lessonsByTrack.map((r) => ({ trackId: r.trackId, count: r._count._all })),
      audioByTrack: audioByTrack.map((r) => ({ trackId: r.trackId, count: r._count._all })),
      vocabularyByTrack: vocabularyByTrack.map((r) => ({
        trackId: r.trackId ?? 'seed',
        count: r._count._all,
      })),
    }),
  );
}

main()
  .catch((error) => {
    console.error('Failed to publish course content to DB:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prismadb.$disconnect();
  });
