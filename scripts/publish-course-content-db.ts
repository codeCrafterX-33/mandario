/**
 * Idempotently sync course lessons and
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
import { courseTrackIds, isCourseTrackId } from '../lib/chinese-course-types';
import { buildCourseVocabularyEntries } from '../lib/course-vocabulary';
import { getHskCheckpointCategory, hskUnitCheckpoints } from '../lib/hsk-unit-checkpoints';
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

  // Prune stale course-synced vocabulary rows without touching manual seed rows (trackId IS NULL).
  for (const tid of tracksToSync) {
    const validIds = entries.filter((e) => e.trackId === tid).map((e) => e.id);
    await prismadb.vocabularyItem.deleteMany({
      where: {
        trackId: tid,
        id: { notIn: validIds },
      },
    });
  }
}

async function syncUnitCheckpoints(): Promise<number> {
  if (requestedTrack && !['hsk-1', 'hsk-2', 'hsk-3'].includes(requestedTrack)) {
    return 0;
  }

  const checkpoints = hskUnitCheckpoints.filter(checkpoint => !requestedTrack || `hsk-${checkpoint.hskLevel}` === requestedTrack);
  const categories = new Map<string, { id: string }>();
  for (const checkpoint of checkpoints) {
    const categoryData = getHskCheckpointCategory(checkpoint.hskLevel);
    if (checkpoint.categorySlug !== categoryData.slug) throw new Error('Checkpoint category does not match its HSK level');
    let category = categories.get(categoryData.slug);
    if (!category) {
      category = await prismadb.examCategory.upsert({
        where: { slug: categoryData.slug }, create: categoryData, update: {}, select: { id: true },
      });
      categories.set(categoryData.slug, category);
    }
    const exam = await prismadb.exam.upsert({
      where: { slug: checkpoint.slug },
      create: {
        categoryId: category.id,
        title: checkpoint.title,
        slug: checkpoint.slug,
        price: 0,
        duration: checkpoint.duration,
        questionCount: checkpoint.questions.length,
        subjects: checkpoint.subjects,
        hskLevel: checkpoint.hskLevel,
        examType: checkpoint.examType,
        allowPinyinToggle: checkpoint.allowPinyinToggle,
      },
      update: {
        categoryId: category.id,
        title: checkpoint.title,
        price: 0,
        duration: checkpoint.duration,
        questionCount: checkpoint.questions.length,
        subjects: checkpoint.subjects,
        hskLevel: checkpoint.hskLevel,
        examType: checkpoint.examType,
        allowPinyinToggle: checkpoint.allowPinyinToggle,
      },
      select: { id: true },
    });

    const validQuestionIds: string[] = [];
    for (let idx = 0; idx < checkpoint.questions.length; idx++) {
      const q = checkpoint.questions[idx];
      const qId = `${checkpoint.slug}:q${String(idx + 1).padStart(2, '0')}`;
      validQuestionIds.push(qId);

      await prismadb.question.upsert({
        where: { id: qId },
        create: {
          id: qId,
          examId: exam.id,
          section: q.section,
          questionText: q.questionText,
          pinyin: q.pinyin,
          englishTranslation: q.englishTranslation,
          audioUrl: q.audioUrl,
          optionA: q.optionA,
          optionB: q.optionB,
          optionC: q.optionC,
          optionD: q.optionD,
          optionE: '',
          optionF: '',
          presentation: q.presentation ? (q.presentation as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
          correctAnswer: q.correctAnswer,
          explanation: q.explanation,
        },
        update: {
          examId: exam.id,
          section: q.section,
          questionText: q.questionText,
          pinyin: q.pinyin,
          englishTranslation: q.englishTranslation,
          audioUrl: q.audioUrl,
          optionA: q.optionA,
          optionB: q.optionB,
          optionC: q.optionC,
          optionD: q.optionD,
          optionE: '',
          optionF: '',
          presentation: q.presentation ? (q.presentation as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
          correctAnswer: q.correctAnswer,
          explanation: q.explanation,
        },
      });
    }

    await prismadb.question.deleteMany({
      where: {
        examId: exam.id,
        id: { notIn: validQuestionIds },
      },
    });
  }

  return checkpoints.length;
}

async function main() {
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
        return !url?.startsWith('https://res.cloudinary.com/') || !url.includes('/video/upload/') ||
          !url.includes(`/mandario/course-audio/${trackId}/`);
      })) {
        throw new Error(`Publish all selected ${trackId} audio to Cloudinary before syncing to Postgres.`);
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
  const unitCheckpointsCount = await syncUnitCheckpoints();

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
