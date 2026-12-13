import { isDeepStrictEqual } from 'node:util';
import { allCourseLessons, courseTracks as bundledTracks } from './chinese-course';
import { compareLessonPlacement, courseTrackIds, isCourseTrackId, type ChineseLesson, type CourseTrack, type CourseTrackId, type RoadmapLessonEntry } from './chinese-course-types';
import { parseCourseLessonDraft } from './course-lesson-editor-validation';

export type PublishedCourseRow = {
  slug:string; trackId:string; lessonNumber:number; unitNumber:number; publishedRevisionId:string|null; content:unknown;
};

const bundledBySlug = new Map(allCourseLessons.map(l => [l.slug,l]));

function roadmapEntry(lesson: ChineseLesson): RoadmapLessonEntry {
  return {
    slug:lesson.slug, number:lesson.number, title:lesson.title, chinese:lesson.chinese, pinyin:lesson.pinyin,
    grammarFocus:lesson.grammar?.map(point => point.title) ?? [], status:'ready',
  };
}

/** Only explicit, complete publications become visible. Never merge arbitrary
 * JSON fields into the bundle or infer publication from a draft / import row. */
export function buildPublishedCourseCatalog(rows: readonly PublishedCourseRow[], withdrawn:readonly string[] = []) {
  const bySlug = new Map(bundledBySlug);
  const changes = new Map<CourseTrackId, ChineseLesson[]>();
  const positions = new Set<string>();
  const publishedSlugs = new Set<string>();
  for (const row of rows) {
    if (!row.publishedRevisionId || !isCourseTrackId(row.trackId)) continue;
    const parsed = parseCourseLessonDraft(row.content,{snapshot:true});
    if (!parsed.ok) continue;
    const l = parsed.lesson;
    if (l.slug !== row.slug || l.trackId !== row.trackId || l.number !== row.lessonNumber || l.unitNumber !== row.unitNumber) continue;
    const position = `${row.trackId}:${l.number}`;
    if (positions.has(position)) continue; // also enforced by the database constraint
    positions.add(position);
    publishedSlugs.add(l.slug);
    const items = changes.get(row.trackId) ?? [];
    items.push(l);
    changes.set(row.trackId,items);
    bySlug.set(l.slug,l);
  }

  const hidden = new Set<string>();
  for (const slug of withdrawn) {
    const book = bundledBySlug.get(slug);
    if (!book || publishedSlugs.has(slug)) continue;
    hidden.add(slug); bySlug.delete(slug);
    const trackId=book.trackId ?? 'elementary-1';
    if (!changes.has(trackId)) changes.set(trackId,[]);
  }
  const tracks: Record<CourseTrackId, CourseTrack> = {...bundledTracks};
  for (const [trackId,published] of changes) {
    const base = bundledTracks[trackId];
    const lessons = [...base.lessons.filter(l=>!hidden.has(l.slug)).map(l => bySlug.get(l.slug)!),
      ...published.filter(l => !bundledBySlug.has(l.slug))].sort(compareLessonPlacement);
    const units = base.units.map(unit => {
      const updated = published.filter(l => l.unitNumber === unit.number);
      if (!updated.length && !unit.lessons.some(l=>hidden.has(l.slug))) return unit;
      const entries = new Map(unit.lessons.filter(l=>!hidden.has(l.slug)).map(l => [l.slug,l]));
      for (const lesson of updated) entries.set(lesson.slug,roadmapEntry(lesson));
      return {...unit, lessons:[...entries.values()].sort((a,b) => a.number-b.number)};
    });
    tracks[trackId] = {...base, lessons, units};
    // Descriptive copy for the original edition sometimes hard-codes its count.
    if (lessons.length !== base.lessons.length) {
      tracks[trackId] = {...tracks[trackId], subtitle:`${lessons.length} lessons across ${units.length} units`,
        syllabusEyebrow:`${lessons.length}-LESSON SYLLABUS`,noteTitle:'Your path through this course',
        noteBody:`Explore all ${lessons.length} lessons in ${base.title}. Pick up where you left off, or choose a unit to review.`};
    }
  }
  const trackList = courseTrackIds.map(id => tracks[id]);
  const lessons = changes.size ? trackList.flatMap(track => track.lessons) : allCourseLessons;
  const findLesson = (slug:string) => bySlug.get(slug);
  const nextLesson = (slug:string) => {
    const current = bySlug.get(slug);
    if (!current) return undefined;
    const trackLessons = tracks[current.trackId ?? 'elementary-1'].lessons;
    return trackLessons[trackLessons.findIndex(l => l.slug === slug) + 1];
  };
  // The spaced-repetition deck is separately imported. Don't link to an
  // empty/stale deck when a publication introduces different words.
  const vocabularyDeckMatches = (slug:string) => {
    const bundled = bundledBySlug.get(slug), live = bySlug.get(slug);
    return !!bundled && !!live && (bundled === live || isDeepStrictEqual(bundled.words,live.words));
  };
  return {tracks, trackList, lessons, findLesson, nextLesson, vocabularyDeckMatches, publishedSlugs:publishedSlugs as ReadonlySet<string>};
}

export const bundledCourseCatalog = buildPublishedCourseCatalog([]);
