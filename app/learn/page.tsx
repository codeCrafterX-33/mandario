import Link from 'next/link';
import {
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

  if (requestedTrack === 'hsk') {
    return <HskLevelsLanding hsk1Track={courseTracks['hsk-1']} hsk2Track={courseTracks['hsk-2']} hsk3Track={courseTracks['hsk-3']} hsk4Track={courseTracks['hsk-4']} />;
  }

  const hasExplicitTrack =
    requestedTrack === 'elementary-1' || requestedTrack === 'hsk-1' || requestedTrack === 'hsk-2' || requestedTrack === 'hsk-3' || requestedTrack === 'hsk-4';

  if (!hasExplicitTrack) {
    return <CourseLibraryLanding tracks={courseTrackList.filter((track) => track.id === 'elementary-1' || track.id === 'hsk-1')} />;
  }

  const activeTrack = resolveCourseTrack(requestedTrack);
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

      <BookShelfHero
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
