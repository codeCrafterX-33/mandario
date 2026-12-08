import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@/generated/prisma/client';

// Union inside PostgreSQL so concurrent devices cannot replace each other's stamps.
export async function mergeCourseStepsAtomic(
  db: Pick<PrismaClient, '$queryRaw'>,
  userId: string,
  lessonSlug: string,
  steps: string[],
  recordActivity = false,
): Promise<string[]> {
  const rows = await db.$queryRaw<{ completedSteps: string[] }[]>`
    INSERT INTO "course_lesson_progress" ("id", "userId", "lessonSlug", "completedSteps", "createdAt", "updatedAt")
    VALUES (${randomUUID()}, ${userId}, ${lessonSlug}, ${steps}::text[], NOW(), NOW())
    ON CONFLICT ("userId", "lessonSlug") DO UPDATE
    SET "completedSteps" = ARRAY(
      SELECT DISTINCT step FROM unnest("course_lesson_progress"."completedSteps" || EXCLUDED."completedSteps") AS step
      ORDER BY step
    ), "updatedAt" = CASE
      WHEN ${recordActivity} OR NOT (EXCLUDED."completedSteps" <@ "course_lesson_progress"."completedSteps") THEN NOW()
      ELSE "course_lesson_progress"."updatedAt" END
    RETURNING "completedSteps"
  `;
  return rows[0].completedSteps;
}
