/**
 * Idempotently sync all course lessons (`elementary-1` + `hsk-1`) and
 * course audio manifests to Neon Postgres (`course_lessons` & `course_audio`).
 *
 * Usage:
 *   npm run course:publish-db
 */

import { config } from 'dotenv';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Prisma } from '../generated/prisma/client';
import { allCourseLessons, courseTracks, type CourseTrackId } from '../lib/chinese-course';
import { prismadb } from '../lib/prismadb';

config({ path: ['.env.local', '.env'], quiet: true });

const trackArg = process.argv.find((arg) => arg.startsWith('--track='));
const requestedTrack = trackArg ? (trackArg.slice('--track='.length) as CourseTrackId) : null;

const AUDIO_MANIFESTS: Array<{ trackId: CourseTrackId; path: string }> = [
  { trackId: 'elementary-1', path: 'content/course/elementary-1/audio-manifest.json' },
  { trackId: 'hsk-1', path: 'content/course/hsk-1/audio-manifest.json' },
].filter((item) => !requestedTrack || item.trackId === requestedTrack);

async function syncLessons() {
  const lessonsToSync = requestedTrack
    ? allCourseLessons.filter((l) => (l.trackId ?? 'elementary-1') === requestedTrack)
    : allCourseLessons;

  for (const lesson of lessonsToSync) {
    const trackId: CourseTrackId = lesson.trackId ?? 'elementary-1';
    const unitTitle =
      courseTracks[trackId]?.units.find((u) => u.number === lesson.unitNumber)?.title ?? '';

    const data = {
      trackId,
      lessonNumber: lesson.number,
      unitNumber: lesson.unitNumber,
      unitTitle,
      title: lesson.title,
      chineseTitle: lesson.chinese,
      pinyinTitle: lesson.pinyin,
      subtitle: lesson.subtitle,
      status: 'ready',
      wordCount: lesson.words.length,
      stepCount: lesson.steps.length,
      content: lesson as unknown as Prisma.InputJsonValue,
    };

    await prismadb.courseLesson.upsert({
      where: { slug: lesson.slug },
      create: {
        slug: lesson.slug,
        ...data,
      },
      update: data,
    });
  }
}

async function syncAudio() {
  const CHUNK_SIZE = 250;

  for (const { trackId, path } of AUDIO_MANIFESTS) {
    const manifest = JSON.parse(readFileSync(path, 'utf8')) as Record<string, string>;
    const entries = Object.entries(manifest);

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

    await prismadb.courseAudio.deleteMany({
      where: {
        trackId,
        cacheKey: { notIn: Object.keys(manifest) },
      },
    });
  }
}

async function main() {
  await syncLessons();
  await syncAudio();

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

  console.log(
    JSON.stringify({
      ok: true,
      lessonsByTrack: lessonsByTrack.map((r) => ({ trackId: r.trackId, count: r._count._all })),
      audioByTrack: audioByTrack.map((r) => ({ trackId: r.trackId, count: r._count._all })),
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
