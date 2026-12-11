import Link from 'next/link';
import { PenLine } from 'lucide-react';
import { getLearningProgressUserId } from '@/lib/clerk-user-sync';
import { loadStudyNextProgress } from '@/lib/study-next-progress';
import { chooseStudyAction } from '@/lib/study-next-action';
import { findCourseResume } from '@/lib/course-resume';
import { ContinueLearning } from '@/components/learn/ContinueLearning';
import {
  hskTrackIds,
  isCourseTrackId,
} from '@/lib/chinese-course-types';
import { getPublishedCourseCatalog } from '@/lib/published-course-reader';
import { summarizeCourseLesson, summarizeCourseTrack } from '@/lib/course-preview';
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
  const userId = await getLearningProgressUserId();
  const trackId = isCourseTrackId(requestedTrack) ? requestedTrack : undefined;
  const tracks = trackId ? [trackId] : requestedTrack === 'hsk' ? [...hskTrackIds] : undefined;
  const [{tracks:courseTracks,trackList:courseTrackList,lessons:allCourseLessons}, {lessons:rows,listening,vocabulary}] = await Promise.all([
    getPublishedCourseCatalog(trackId),
    userId ? loadStudyNextProgress(userId, tracks) : {lessons:[],listening:null,vocabulary:null},
  ]);
  const savedProgress = Object.fromEntries(rows.map(row => [row.lessonSlug, row.completedSteps]));
  const resume = findCourseResume(rows, allCourseLessons, courseTrackList, tracks);
  const lastVisit = rows.find(row => row.lessonSlug === resume?.lastLessonSlug);
  const startingTrack = courseTracks[trackId ?? (requestedTrack === 'hsk' ? 'hsk-1' : 'elementary-1')];
  const firstLesson = startingTrack.lessons[0];
  const nextAction = chooseStudyAction({
    lesson: resume && lastVisit ? { resume, updatedAt: lastVisit.updatedAt } : null,
    listening,
    vocabulary,
    firstLesson: {
      title: firstLesson.title,
      detail: `${startingTrack.title} · Lesson ${firstLesson.number}`,
      href: `/learn/${firstLesson.slug}`,
      action: 'Start lesson',
    },
  });

  if (requestedTrack === 'hsk') {
    const volumes = hskTrackIds.map(id => {
      const { lessons, units } = courseTracks[id];
      return {
        id,
        ready: lessons.length,
        total: units.reduce((count, unit) => count + unit.lessons.length, 0),
      };
    });
    return <HskLevelsLanding resume={resume} nextAction={nextAction} volumes={volumes} />;
  }

  if (!isCourseTrackId(requestedTrack)) {
    const hskTracks = hskTrackIds.map(id => summarizeCourseTrack(courseTracks[id]));
    return <CourseLibraryLanding
      nextAction={nextAction}
      tracks={[courseTracks['elementary-1'], courseTracks['hsk-1']].map(summarizeCourseTrack)}
      hsk={{
        levelCount: hskTracks.length,
        readyLessons: hskTracks.reduce((sum, track) => sum + track.readyLessons, 0),
        totalLessons: hskTracks.reduce((sum, track) => sum + track.totalLessons, 0),
      }}
    />;
  }

  const activeTrack = courseTracks[requestedTrack];
  const lessonPreviews = activeTrack.lessons.map(summarizeCourseLesson);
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

      <ContinueLearning nextAction={nextAction} track={activeTrack.id} />
      <BookShelfHero
        lastStudiedSlug={resume?.lastLessonSlug} initialProgress={savedProgress}
        key={`shelf-${activeTrack.id}`}
        lessons={lessonPreviews}
        topBadge={activeTrack.badge}
        brandZh={activeTrack.chineseTitle}
      />

      <main className="learn-shell">
        <div className="learn-wrap">
          <Link href={activeTrack.id === "hsk-2" ? "/learn/characters?level=2" : "/learn/characters"} prefetch={false} className="lib-listening-banner lib-character-banner">
            <span className="lib-listening-icon" aria-hidden="true"><PenLine size={22} /></span>
            <span className="lib-listening-copy">
              <span className="lib-listening-eyebrow">HSK 1 &amp; 2 · HANDWRITING</span>
              <strong>Character Lab</strong>
              <p>Trace characters from your HSK 1 and HSK 2 lessons, then write them from memory.</p>
            </span>
            <span className="lib-listening-cta">Open Character Lab →</span>
          </Link>
          <CourseRoadmap
            key={`roadmap-${activeTrack.id}-${initialUnit ?? 'all'}`}
            units={activeTrack.units}
            lessons={lessonPreviews.map(({ slug, number, title, steps }) => ({ slug, number, title, steps }))}
            accountUserId={userId}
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
