import type { Prisma, PrismaClient } from "../generated/prisma/client";
import { courseTracks } from "./chinese-course";
import type { ChineseLesson } from "./chinese-course-types";

// The same transaction lock is used by the importer and editor even when a slug has
// no CourseLesson row yet. Waiting writers read the committed result after acquiring it.
export async function lockCourseLesson(tx: Prisma.TransactionClient, slug: string) {
  await tx.$queryRaw`SELECT TRUE AS "locked" FROM pg_advisory_xact_lock(hashtextextended(${'mandario:lesson-editor:' + slug}::text, 0))`;
}

export function courseLessonSnapshot(lesson: ChineseLesson) {
  const trackId = lesson.trackId ?? "elementary-1";
  return {
    trackId, lessonNumber: lesson.number, unitNumber: lesson.unitNumber,
    unitTitle: courseTracks[trackId].units.find(u => u.number === lesson.unitNumber)?.title ?? "",
    title: lesson.title, chineseTitle: lesson.chinese, pinyinTitle: lesson.pinyin, subtitle: lesson.subtitle,
    status: "ready", wordCount: lesson.words.length, stepCount: lesson.steps.length,
    content: lesson as unknown as Prisma.InputJsonValue,
  };
}

// A manual publish owns the row from then on. A draft on its own does not
// change what a running learner sees and does not disable normal file imports.
export function importBundledCourseLesson(db: PrismaClient, lesson: ChineseLesson) {
  return db.$transaction(async tx => {
    await lockCourseLesson(tx, lesson.slug);
    const row = await tx.courseLesson.findUnique({ where: { slug: lesson.slug }, select: { publishedRevisionId: true } });
    if (row?.publishedRevisionId || await tx.courseLessonRevision.findFirst({where:{slug:lesson.slug,kind:"withdraw"},select:{id:true}})) return false;
    const data = courseLessonSnapshot(lesson);
    await tx.courseLesson.upsert({ where: { slug: lesson.slug }, create: { slug: lesson.slug, ...data }, update: data });
    return true;
  }, { isolationLevel: "ReadCommitted" });
}
