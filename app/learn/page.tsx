import { Suspense } from 'react';
import Link from 'next/link';
import { WebScreenSkeleton } from '@/components/ui/WebScreenSkeleton';
import { PenLine } from 'lucide-react';
import { getLearningProgressUserId } from '@/lib/clerk-user-sync';
import { loadStudyNextProgress } from '@/lib/study-next-progress';
import { miniCourses, miniCourseProgressSlug } from '@/lib/mini-course-catalog';
import { MiniCourseCard, MiniCourseCardProgress } from '@/components/learn/MiniCourseCard';
import { chooseStudyAction } from '@/lib/study-next-action';
import { findCourseResume } from '@/lib/course-resume';
import { ContinueLearning } from '@/components/learn/ContinueLearning';
import {
  type CourseTrack,
  type CourseTrackId,
  hskTrackIds,
  isCourseTrackId,
} from '@/lib/chinese-course-types';
import { getPublishedCourseCatalog } from '@/lib/published-course-reader';
import { summarizeCourseLesson, summarizeCourseTrack } from '@/lib/course-preview';
import hsk5Targets from '@/content/course/hsk-5/official-vocabulary.json';
import hsk6Targets from '@/content/course/hsk-6/official-vocabulary.json';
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

// Count each target once, even when a word has cards in several lessons.
// Only the summary, not the reference lists, goes to the client shelf.
function advancedCardCoverage({ id, lessons }: CourseTrack) {
  if (id !== 'hsk-5' && id !== 'hsk-6') return null;
  const targets = id === 'hsk-5' ? hsk5Targets : hsk6Targets;
  const taught = new Set(lessons.flatMap(lesson => lesson.words.map(word => word.hanzi)));
  const count = targets.filter(word => taught.has(word)).length;
  return `Lesson cards cover ${count.toLocaleString('en-US')} of ${targets.length.toLocaleString('en-US')} target words introduced at this level.`;
}

export default async function LearnPage({
  searchParams,
}: {
  searchParams: Promise<{ track?: string; unit?: string }>;
}) {
  const { track: requestedTrack, unit: requestedUnit } = await searchParams;
  const userId = await getLearningProgressUserId();
  const data = loadCourseData(userId, requestedTrack);
  if (!isCourseTrackId(requestedTrack) && requestedTrack !== 'hsk') {
    return (
      <main className="lib-stage">
        <div className="lib-wrap">
          <Suspense fallback={<WebScreenSkeleton variant="summary" label="Loading your course library…" className="mb-6" />}>
            {data.then(({ nextAction }) => <ContinueLearning nextAction={nextAction} />)}
          </Suspense>
          <header className="lib-header">
            <p className="lib-eyebrow">MANDARIO STUDY LIBRARY</p>
            <h1>Choose your Mandarin bookshelf</h1>
            <p>
              Pick a structured textbook track below to open its interactive 3D shelf,
              spoken tone labs, stroke practice, and real-world checkpoints.
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Link className="lib-back-link" href="/learn/placement">Find my HSK level →</Link>
              <Link className="lib-back-link" href="/learn/mini-courses">Browse mini-courses →</Link>
            </div>
          </header>
          <Suspense fallback={<WebScreenSkeleton variant="cards" count={2} label="Loading courses" decorative />}>
            {data.then(libraryBooks)}
          </Suspense>
          <section id="mini-courses" aria-labelledby="mini-courses-heading" className="mt-12 scroll-mt-28 border-t border-ink/20 pt-7">
            <h2 id="mini-courses-heading" className="font-serif text-3xl text-ink">Mini-courses</h2>
            <div className="mt-4 space-y-4">
              {miniCourses.map((course) => (
                <MiniCourseCard key={course.id} course={course} progress={userId && (
                  <Suspense fallback={null}>
                    {data.then(({ savedProgress }) => (
                      <MiniCourseCardProgress course={course} completed={savedProgress[miniCourseProgressSlug(course.id)]} />
                    ))}
                  </Suspense>
                )} />
              ))}
            </div>
          </section>
        </div>
      </main>
    );
  }

  const isHsk = requestedTrack !== 'elementary-1';
  const contents = data.then(result => courseShelf(result, requestedTrack, requestedUnit, userId));
  return (
    <div className="learn-page">
      {requestedTrack === 'hsk' ? (
        <div className="lib-track-topbar lib-track-topbar-dark">
          <div
            className="lib-track-topbar-inner"
            role="navigation"
            aria-label="Course library navigation"
          >
            <Link href="/learn" prefetch={false} className="lib-back-link">
              ← All Course Books
            </Link>
            <Link href="/learn/placement" className="lib-back-link">Find my HSK level</Link>
            <Link
              href="/learn?track=elementary-1"
              prefetch={false}
              className="lib-switch-link"
            >
              Switch to Elementary Comprehensive I →
            </Link>
          </div>
        </div>
      ) : (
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
      )}
      {userId ? (
        <Suspense key={requestedTrack} fallback={
          <div className="mx-auto grid max-w-6xl gap-5 px-4 py-6">
            <WebScreenSkeleton variant="summary" label="Loading course progress" decorative />
            <WebScreenSkeleton variant="shelf" label="Loading your bookshelf…" />
          </div>
        }>
          {contents}
        </Suspense>
      ) : await contents}
    </div>
  );
}

async function loadCourseData(userId: string | null, requestedTrack?: string) {
  const trackId = isCourseTrackId(requestedTrack) ? requestedTrack : undefined;
  const tracks = trackId ? [trackId] : requestedTrack === 'hsk' ? [...hskTrackIds] : undefined;
  const [{tracks:courseTracks,trackList:courseTrackList,lessons:allCourseLessons}, {lessons:rows,listening,vocabulary}] = await Promise.all([
    getPublishedCourseCatalog(trackId),
    userId ? loadStudyNextProgress(userId, tracks) : {lessons:[],listening:null,vocabulary:null},
  ]);
  const savedProgress = Object.fromEntries(rows.map(row => [row.lessonSlug, row.completedSteps]));
  const resume = findCourseResume(rows, allCourseLessons, courseTrackList, tracks);
  const lastVisit = rows.find(row => row.lessonSlug === resume?.lastLessonSlug);
  const startingTrack = courseTracks[tracks?.[0] ?? 'elementary-1'];
  const firstLesson = startingTrack.lessons[0];
  const nextAction = chooseStudyAction({
    lesson: resume && lastVisit ? { resume, updatedAt: lastVisit.updatedAt } : null,
    listening,
    vocabulary,
    firstLesson: {
      title: firstLesson?.title ?? 'Browse lessons',
      detail: firstLesson ? `${startingTrack.title} · Lesson ${firstLesson.number}` : startingTrack.title,
      href: firstLesson ? `/learn/${firstLesson.slug}` : "/learn",
      action: firstLesson ? 'Start lesson' : 'Browse courses',
    },
  });

  return { courseTracks, resume, nextAction, savedProgress };
}

type CourseData = Awaited<ReturnType<typeof loadCourseData>>;

function libraryBooks({ courseTracks }: CourseData) {
  const hskTracks = hskTrackIds.map(id => summarizeCourseTrack(courseTracks[id]));
  return <CourseLibraryLanding
    tracks={[courseTracks['elementary-1'], courseTracks['hsk-1']].map(summarizeCourseTrack)}
    hsk={{
      levelCount: hskTracks.length,
      readyLessons: hskTracks.reduce((sum, track) => sum + track.readyLessons, 0),
      totalLessons: hskTracks.reduce((sum, track) => sum + track.totalLessons, 0),
    }}
  />;
}

function courseShelf(
  { courseTracks, resume, nextAction, savedProgress }: CourseData,
  requestedTrack: CourseTrackId | 'hsk',
  requestedUnit: string | undefined,
  userId: string | null,
) {
  if (requestedTrack === 'hsk') {
    const volumes = hskTrackIds.map(id => {
      const { lessons, units } = courseTracks[id];
      return {
        id,
        ready: lessons.length,
        total: units.reduce((count, unit) => count + unit.lessons.length, 0),
        cardCoverage: advancedCardCoverage(courseTracks[id]),
      };
    });
    return <HskLevelsLanding resume={resume} nextAction={nextAction} volumes={volumes} />;
  }

  const activeTrack = courseTracks[requestedTrack];
  const lessonPreviews = activeTrack.lessons.map(summarizeCourseLesson);
  const cardCoverage = advancedCardCoverage(activeTrack);
  const parsedUnit = requestedUnit ? Number.parseInt(requestedUnit, 10) : Number.NaN;
  const initialUnit =
    Number.isInteger(parsedUnit) && activeTrack.units.some((u) => u.number === parsedUnit)
      ? parsedUnit
      : undefined;

  return (
    <>
      <ContinueLearning nextAction={nextAction} track={activeTrack.id} />
      <BookShelfHero
        resume={resume}
        lastStudiedSlug={resume?.lastLessonSlug}
        initialProgress={savedProgress}
        key={`shelf-${activeTrack.id}-${resume?.lessonSlug ?? 'start'}`}
        lessons={lessonPreviews}
        topBadge={activeTrack.badge}
        brandZh={activeTrack.chineseTitle}
      />

      <main className="learn-shell">
        <div className="learn-wrap">
          <Link href={activeTrack.id.startsWith("hsk-") ? `/learn/characters?level=${activeTrack.id.slice(-1)}` : "/learn/characters"} prefetch={false} className="lib-listening-banner lib-character-banner">
            <span className="lib-listening-icon" aria-hidden="true"><PenLine size={22} /></span>
            <span className="lib-listening-copy">
              <span className="lib-listening-eyebrow">HSK 1–6 · HANDWRITING</span>
              <strong>Character Lab</strong>
              <p>Trace characters from HSK 1–6, then write them from memory.</p>
            </span>
            <span className="lib-listening-cta">Open Character Lab →</span>
          </Link>
          <CourseRoadmap
            key={`roadmap-${userId ?? 'local'}-${activeTrack.id}-${initialUnit ?? 'all'}`}
            units={activeTrack.units}
            lessons={lessonPreviews.map(({ slug, number, title, steps }) => ({ slug, number, title, steps }))}
            accountUserId={userId}
            resume={resume}
            initialProgress={savedProgress}
            trackId={activeTrack.id}
            initialUnit={initialUnit}
            syllabusEyebrow={activeTrack.syllabusEyebrow}
            syllabusHeading={activeTrack.syllabusHeading}
          />

          <aside className="learn-note">
            <strong>{activeTrack.noteTitle}</strong>
            <p>{activeTrack.noteBody}</p>
            {cardCoverage && <p>{cardCoverage}</p>}
          </aside>
        </div>
      </main>
    </>
  );
}
