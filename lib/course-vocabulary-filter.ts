import { isCourseTrackId, type CourseTrackId } from "./chinese-course-types";

function normalizeSearch(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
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
  preferEntry?: (item: T) => boolean,
): T[] {
  const { selectedLevel, selectedTrack, selectedLesson, query } = options;
  const q = normalizeSearch(query);
  const matches = (item: T) => !q || [item.hanzi, item.pinyin, item.english].some(
    value => normalizeSearch(value).includes(q),
  );

  if (selectedTrack !== "all") {
    return items
      .filter((item) => {
        if (item.trackId !== selectedTrack) return false;
        if (selectedLesson !== "all" && item.lessonNumber !== selectedLesson) {
          return false;
        }
        return matches(item);
      })
      .sort((a, b) => {
        const lessonDiff = (a.lessonNumber ?? 0) - (b.lessonNumber ?? 0);
        if (lessonDiff !== 0) return lessonDiff;
        return (a.orderIndex ?? 0) - (b.orderIndex ?? 0);
      });
  }

  // Prefer HSK lesson cards and recordings when deduplicating by level and hanzi.
  const rank = (item: T) => {
    let score = 0;
    if (isCourseTrackId(item.trackId)) score += item.trackId === "elementary-1" ? 2 : 4;
    if (item.audioUrl) score += 1;
    return score;
  };

  const deduped = new Map<string, T>();
  for (const item of items) {
    // Elementary I shares a stored level with HSK 1, not its syllabus.
    if (selectedLevel !== "all" && (item.hskLevel !== selectedLevel || item.trackId === "elementary-1")) continue;
    const key = `${item.hskLevel}:${item.hanzi}`;
    const existing = deduped.get(key);
    const preferred = preferEntry?.(item) ?? false;
    const existingPreferred = existing ? preferEntry?.(existing) ?? false : false;
    if (!existing || (preferred !== existingPreferred ? preferred : rank(item) > rank(existing))) {
      deduped.set(key, item);
    }
  }

  return Array.from(deduped.values()).filter(matches);
}
