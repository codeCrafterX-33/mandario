import { courseTracks, type CourseTrackId } from "./chinese-course";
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
  trackId?: CourseTrackId,
): CourseVocabularyRecord[] {
  const trackIds: CourseTrackId[] = trackId
    ? [trackId]
    : ["hsk-1", "hsk-2", "hsk-3", "elementary-1"];
  const entries: CourseVocabularyRecord[] = [];

  for (const tid of trackIds) {
    const track = courseTracks[tid];
    const lessons = [...track.lessons].sort((a, b) => a.number - b.number);

    for (const lesson of lessons) {
      const seenHanzi = new Set<string>();
      lesson.words.forEach((word, orderIndex) => {
        if (seenHanzi.has(word.hanzi)) return;
        seenHanzi.add(word.hanzi);

        entries.push({
          id: buildCourseVocabularyId(tid, lesson.number, word.hanzi),
          hskLevel: tid === "hsk-3" ? 3 : tid === "hsk-2" ? 2 : 1,
          hanzi: word.hanzi,
          pinyin: word.pinyin,
          english: word.meaning,
          partOfSpeech: word.pos ?? null,
          exampleHanzi: word.example?.zh ?? null,
          examplePinyin: word.example?.pinyin ?? null,
          exampleEnglish: word.example?.en ?? null,
          audioUrl: resolveCourseAudioUrl(word.hanzi, "female", tid) ?? null,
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
  const track: CourseTrackId | undefined =
    params.track === "hsk-1" || params.track === "hsk-2" || params.track === "hsk-3" || params.track === "elementary-1"
      ? params.track
      : undefined;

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

export function filterVocabularyEntries<
  T extends {
    hskLevel: number;
    hanzi: string;
    pinyin: string;
    english: string;
    audioUrl: string | null;
    trackId?: string | null;
    lessonNumber?: number | null;
    orderIndex?: number;
  },
>(
  items: T[],
  options: {
    selectedLevel: number | "all";
    selectedTrack: CourseTrackId | "all";
    selectedLesson: number | "all";
    query: string;
  },
): T[] {
  const { selectedLevel, selectedTrack, selectedLesson, query } = options;
  const q = query.trim().toLowerCase();

  if (selectedTrack !== "all") {
    return items
      .filter((item) => {
        if (item.trackId !== selectedTrack) return false;
        if (selectedLesson !== "all" && item.lessonNumber !== selectedLesson) {
          return false;
        }
        if (!q) return true;
        return (
          item.hanzi.toLowerCase().includes(q) ||
          item.pinyin.toLowerCase().includes(q) ||
          item.english.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const lessonDiff = (a.lessonNumber ?? 0) - (b.lessonNumber ?? 0);
        if (lessonDiff !== 0) return lessonDiff;
        return (a.orderIndex ?? 0) - (b.orderIndex ?? 0);
      });
  }

  // Unfiltered HSK view: deduplicate by hanzi, preferring hsk-1 and clips with audioUrl.
  const rank = (item: T) => {
    let score = 0;
    if ((item.trackId === "hsk-1" || item.trackId === "hsk-2" || item.trackId === "hsk-3")) score += 4;
    else if (item.trackId === "elementary-1") score += 2;
    if (item.audioUrl) score += 1;
    return score;
  };

  const deduped = new Map<string, T>();
  for (const item of items) {
    if (selectedLevel !== "all" && item.hskLevel !== selectedLevel) continue;
    const key = `${item.hskLevel}:${item.hanzi}`;
    const existing = deduped.get(key);
    if (!existing || rank(item) > rank(existing)) {
      deduped.set(key, item);
    }
  }

  return Array.from(deduped.values()).filter((item) => {
    if (!q) return true;
    return (
      item.hanzi.toLowerCase().includes(q) ||
      item.pinyin.toLowerCase().includes(q) ||
      item.english.toLowerCase().includes(q)
    );
  });
}
