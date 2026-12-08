import Link from 'next/link';
import { auth } from '@clerk/nextjs/server';
import { isClerkConfigured, isDatabaseConfigured } from '@/lib/env-flags';
import { prismadb } from '@/lib/prismadb';
import { findCourseResume } from '@/lib/course-resume';
import { ContinueLearning } from '@/components/learn/ContinueLearning';
import {
  allCourseLessons,
  courseTrackList,
  courseTracks,
  resolveCourseTrack,
} from '@/lib/chinese-course';
import { BookShelfHero } from '@/components/learn/BookShelfHero';
import { CourseLibraryLanding } from '@/components/learn/CourseLibraryLanding';
import { CourseRoadmap } from '@/components/learn/CourseRoadmap';
import { HskLevelsLanding } from '@/components/learn/HskLevelsLanding';
import '@/components/learn/course-library.css';
import '@/components/learn/learn.css';

export const metadata = {
  title: 'Learn Chinese',
  description:
    'Structured Mandarin pathways featuring Mandario HSK 1–6 and Elementary Comprehensive I with an interactive 3D textbook shelf, tones, grammar guides, character tracing, and conversations.',
};

export default async function LearnPage({
  searchParams,
}: {
  searchParams: Promise<{ track?: string; unit?: string }>;
}) {
  const { track: requestedTrack, unit: requestedUnit } = await searchParams;
  const { userId } = isClerkConfigured() ? await auth() : { userId: null };
  const rows = userId && isDatabaseConfigured() ? await prismadb.courseLessonProgress.findMany({
    where: { userId }, select: { lessonSlug: true, completedSteps: true, updatedAt: true },
    orderBy: [{ updatedAt: 'desc' }, { lessonSlug: 'asc' }],
  }) : [];
  const savedProgress = Object.fromEntries(rows.map(row => [row.lessonSlug, row.completedSteps]));
  const resumeFor = (tracks?: string[]) => findCourseResume(rows, allCourseLessons, courseTrackList, tracks);


  if (requestedTrack === 'hsk') {
    return <HskLevelsLanding resume={resumeFor(courseTrackList.filter(t => t.id.startsWith("hsk-")).map(t => t.id))} hsk1Track={courseTracks['hsk-1']} hsk2Track={courseTracks['hsk-2']} hsk3Track={courseTracks['hsk-3']} hsk4Track={courseTracks['hsk-4']} />;
  }

  const hasExplicitTrack =
    requestedTrack === 'elementary-1' || requestedTrack === 'hsk-1' || requestedTrack === 'hsk-2' || requestedTrack === 'hsk-3' || requestedTrack === 'hsk-4';

  if (!hasExplicitTrack) {
    return <CourseLibraryLanding resume={resumeFor()} tracks={courseTrackList.filter((track) => track.id === 'elementary-1' || track.id === 'hsk-1')} />;
  }

  const activeTrack = resolveCourseTrack(requestedTrack);
  const resume = resumeFor([activeTrack.id]);
  const isHsk = activeTrack.id !== 'elementary-1';
  const parsedUnit = requestedUnit ? Number.parseInt(requestedUnit, 10) : Number.NaN;
  const initialUnit =
    Number.isInteger(parsedUnit) && activeTrack.units.some((u) => u.number === parsedUnit)
      ? parsedUnit
      : undefined;

  return (
    <div className="learn-page">
      <div className="lib-track-topbar">
        <div
          className="lib-track-topbar-inner"
          role="navigation"
          aria-label="Course library navigation"
        >
          <Link
            href={isHsk ? '/learn?track=hsk' : '/learn'}
            prefetch={false}
            className="lib-back-link"
          >
            {isHsk ? '← All HSK Levels' : '← All Course Books'}
          </Link>
          <Link
            href={isHsk ? '/learn' : '/learn?track=hsk'}
            prefetch={false}
            className="lib-switch-link"
          >
            {isHsk ? 'All Course Books →' : 'Browse Mandario HSK →'}
          </Link>
        </div>
      </div>

      <ContinueLearning resume={resume} />
      <BookShelfHero
        lastStudiedSlug={resume?.lastLessonSlug} initialProgress={savedProgress}
        key={`shelf-${activeTrack.id}`}
        lessons={activeTrack.lessons}
        topBadge={activeTrack.badge}
        brandZh={activeTrack.chineseTitle}
      />

      <main className="learn-shell">
        <div className="learn-wrap">
          <CourseRoadmap
            key={`roadmap-${activeTrack.id}-${initialUnit ?? 'all'}`}
            units={activeTrack.units}
            lessons={activeTrack.lessons}
            trackId={activeTrack.id}
            initialUnit={initialUnit}
            syllabusEyebrow={activeTrack.syllabusEyebrow}
            syllabusHeading={activeTrack.syllabusHeading}
          />

          <aside className="learn-note">
            <strong>{activeTrack.noteTitle}</strong>
            <p>{activeTrack.noteBody}</p>
          </aside>
        </div>
      </main>
    </div>
  );
}
