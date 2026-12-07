import type { CourseTrackId } from "./chinese-course-types";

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
    if ((item.trackId === "hsk-1" || item.trackId === "hsk-2" || item.trackId === "hsk-3" || item.trackId === "hsk-4")) score += 4;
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
