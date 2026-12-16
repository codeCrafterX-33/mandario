import { directVocabularyPlaybackUrl, vocabularyPlaybackUrl } from "./r2-vocabulary";
import { courseTracks, type CourseTrackId } from "./chinese-course";
import { hskTrackIds, isCourseTrackId } from "./chinese-course-types";
import { resolveCourseAudioUrl } from "./course-audio";

export type CourseVocabularyRecord = {
  id: string;
  hskLevel: number;
  hanzi: string;
  pinyin: string;
  english: string;
  partOfSpeech: string | null;
  exampleHanzi: string | null;
  examplePinyin: string | null;
  exampleEnglish: string | null;
  audioUrl: string | null;
  trackId: CourseTrackId | null;
  lessonNumber: number | null;
  lessonSlug: string | null;
  lessonTitle: string | null;
  orderIndex: number;
};

export function resolveStoredVocabularyPlayback(
  item: Pick<CourseVocabularyRecord, "hanzi" | "pinyin" | "audioUrl">,
): string | null {
  if (item.audioUrl) return directVocabularyPlaybackUrl(item.audioUrl);

  // Loose cards can share a taught clip only when the full reading agrees.
  const normalize = (pinyin: string) => pinyin.normalize("NFC").replace(/\s/g, "").toLowerCase();
  const reading = normalize(item.pinyin);
  for (const track of [...hskTrackIds, "elementary-1"] as const) {
    const taught = courseTracks[track].lessons.some(lesson =>
      lesson.words?.some(word => word.hanzi === item.hanzi && normalize(word.pinyin) === reading));
    if (taught) {
      const url = resolveCourseAudioUrl(item.hanzi, "female", track);
      if (url) return directVocabularyPlaybackUrl(url);
    }
  }
  return null;
}

export type CourseLessonDeck = {
  number: number;
  slug: string;
  title: string;
  chinese: string;
  wordCount: number;
};

export function buildCourseVocabularyId(
  trackId: CourseTrackId,
  lessonNumber: number,
  hanzi: string,
): string {
  return `course:${trackId}:l${lessonNumber}:${hanzi}`;
}

export function buildCourseVocabularyEntries(
  trackId?: CourseTrackId, lessonNumber?: number,
): CourseVocabularyRecord[] {
  const trackIds: CourseTrackId[] = trackId
    ? [trackId]
    : [...hskTrackIds, "elementary-1"];
  const entries: CourseVocabularyRecord[] = [];

  for (const tid of trackIds) {
    const track = courseTracks[tid];
    const lessons = [...track.lessons].sort((a, b) => a.number - b.number);

    for (const lesson of lessons) {
      if (lessonNumber !== undefined && lesson.number !== lessonNumber) continue;
      const seenHanzi = new Set<string>();
      lesson.words.forEach((word, orderIndex) => {
        if (seenHanzi.has(word.hanzi)) return;
        seenHanzi.add(word.hanzi);

        entries.push({
          id: buildCourseVocabularyId(tid, lesson.number, word.hanzi),
          hskLevel: tid === "elementary-1" ? 1 : Number(tid.slice(-1)),
          hanzi: word.hanzi,
          pinyin: word.pinyin,
          english: word.meaning,
          partOfSpeech: word.pos ?? null,
          exampleHanzi: word.example?.zh ?? null,
          examplePinyin: word.example?.pinyin ?? null,
          exampleEnglish: word.example?.en ?? null,
          audioUrl: vocabularyPlaybackUrl(resolveCourseAudioUrl(word.hanzi, "female", tid) ?? "") || null,
          trackId: tid,
          lessonNumber: lesson.number,
          lessonSlug: lesson.slug,
          lessonTitle: lesson.title,
          orderIndex,
        });
      });
    }
  }

  return entries;
}

export function getCourseVocabularyGlosses(trackId?: CourseTrackId, lessonNumber?: number): Map<string, string> {
  const glosses = new Map<string, string>();
  for (const track of trackId ? [courseTracks[trackId]] : Object.values(courseTracks)) {
    for (const lesson of track.lessons) {
      if (lessonNumber !== undefined && lesson.number !== lessonNumber) continue;
      for (const word of lesson.words) {
        const id = buildCourseVocabularyId(track.id, lesson.number, word.hanzi);
        if (!glosses.has(id)) glosses.set(id, word.meaning);
      }
    }
  }
  return glosses;
}

export function getCourseLessonDecks(trackId: CourseTrackId): CourseLessonDeck[] {
  return [...courseTracks[trackId].lessons]
    .sort((a, b) => a.number - b.number)
    .map((lesson) => {
      const uniqueWords = new Set(lesson.words.map((w) => w.hanzi));
      return {
        number: lesson.number,
        slug: lesson.slug,
        title: lesson.title,
        chinese: lesson.chinese,
        wordCount: uniqueWords.size,
      };
    });
}

export function parseVocabularyQuery(params: {
  level?: string;
  track?: string;
  lesson?: string;
}): {
  level?: number;
  track?: CourseTrackId;
  lesson?: number;
} {
  const level = /^[1-6]$/.test(params.level ?? "") ? Number(params.level) : undefined;
  const track = isCourseTrackId(params.track) ? params.track : undefined;

  let lesson: number | undefined;
  if (/^\d+$/.test(params.lesson ?? "")) {
    const parsedLesson = Number(params.lesson);
    const targetTrack = track ?? "hsk-1";
    const exists = courseTracks[targetTrack].lessons.some(
      (item) => item.number === parsedLesson,
    );
    if (exists) {
      lesson = parsedLesson;
    }
  }

  return { level, track, lesson };
}

export { filterVocabularyEntries } from "./course-vocabulary-filter";
