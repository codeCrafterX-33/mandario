import { Prisma } from '../generated/prisma/client';
import { cache } from 'react';
import type { CourseTrackId } from './chinese-course-types';
import { isDatabaseConfigured } from './env-flags';
import { prismadb } from './prismadb';
import { buildPublishedCourseCatalog, bundledCourseCatalog, type PublishedCourseRow } from './published-course-catalog';

type Scope = { trackId?: CourseTrackId; slug?: { in: string[] } };

export async function readPublishedCourseCatalog(db: Pick<typeof prismadb, '$queryRaw'>, scope: Scope = {}) {
  // One statement observes publishing/withdrawal atomically. History is never returned;
  // only a still-current withdrawal can hide a slug a future bundle introduces.
  if (scope.slug?.in.length===0) return bundledCourseCatalog;
  const track = scope.trackId ? Prisma.sql`AND "trackId" = ${scope.trackId}` : Prisma.empty;
  const slugs = scope.slug ? Prisma.sql`AND slug IN (${Prisma.join(scope.slug.in)})` : Prisma.empty;
  const rows = await db.$queryRaw<(PublishedCourseRow & {withdrawn:boolean})[]>`
    SELECT slug,"trackId","lessonNumber","unitNumber","publishedRevisionId",content,FALSE AS withdrawn
    FROM "course_lessons" WHERE "publishedRevisionId" IS NOT NULL ${track} ${slugs}
    UNION ALL
    SELECT DISTINCT r.slug,NULL::text,NULL::integer,NULL::integer,NULL::text,NULL::jsonb,TRUE FROM "course_lesson_revisions" r
    WHERE r.kind='withdraw' ${track} ${slugs}
      AND NOT EXISTS (SELECT 1 FROM "course_lessons" c WHERE c.slug=r.slug AND c."publishedRevisionId" IS NOT NULL)`;
  return rows.length ? buildPublishedCourseCatalog(rows.filter(r=>!r.withdrawn),rows.filter(r=>r.withdrawn).map(r=>r.slug)) : bundledCourseCatalog;
}

async function queryPublications(scope: Scope) {
  return isDatabaseConfigured() ? readPublishedCourseCatalog(prismadb,scope) : bundledCourseCatalog;
}

// No cross-request caching of draft/published data. The learner sees the next
// publication on their next request. Scope the query to one track when possible.
export const getPublishedCourseCatalog = cache(async (trackId?: CourseTrackId) => {
  try { return await queryPublications(trackId ? {trackId} : {}); }
  catch {
    console.warn('Course publications are unavailable. Serving the bundled curriculum.');
    return bundledCourseCatalog;
  }
});

// For mutations, never treat an unreadable publication as a missing lesson or
// silently discard its offline progress. The calling route returns a retryable error.
export async function getPublishedLessonsBySlug(slugs: string[]) {
  const valid = [...new Set(slugs.filter(slug => slug.length <= 96 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)))];
  return valid.length ? queryPublications({slug:{in:valid}}) : bundledCourseCatalog;
}

export const getPublishedLessonAndNext = cache(async (slug:string) => {
  const bundled = bundledCourseCatalog.findLesson(slug);
  let trackId = bundled?.trackId;
  if (!trackId) {
    const catalog = await getPublishedLessonsBySlug([slug]);
    trackId = catalog.findLesson(slug)?.trackId;
  }
  if (!trackId) return undefined;
  const catalog = await getPublishedCourseCatalog(trackId);
  const lesson = catalog.findLesson(slug);
  const next = catalog.nextLesson(slug);
  const nextLesson = next && {slug:next.slug, title:next.title, number:next.number};
  return lesson ? {lesson, nextLesson, isPublished:catalog.publishedSlugs.has(slug), vocabularyDeckReady:catalog.vocabularyDeckMatches(slug)} : undefined;
});
