import { isPlayableAudioKey } from "./r2-vocabulary-allowlist";
import { directVocabularyPlaybackUrl, vocabularyPlaybackUrl } from "./r2-vocabulary";
import { courseTracks, type CourseTrackId } from "./chinese-course";
import { hskTrackIds, isCourseTrackId } from "./chinese-course-types";
import { manifestsByTrack, resolveCourseAudioUrl } from "./course-audio";
import { indexTaughtVocabularyRecordings } from "./vocabulary-audio-reading";
import { supplementalRecordingObjectKey, supplementalVocabulary, type SupplementalVocabularyItem } from "./supplemental-vocabulary";
import { normalizeVocabularyReading } from "./vocabulary-reading";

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

let taughtWordRecordings: ReturnType<typeof indexTaughtVocabularyRecordings> | undefined;
function getTaughtWordRecordings() {
  if (!taughtWordRecordings) {
    const entries: Array<{ hanzi: string; pinyin: string; url: string }> = [];
    for (const track of [...hskTrackIds, "elementary-1"] as const) {
      const manifest = manifestsByTrack[track];
      for (const lesson of courseTracks[track].lessons) {
        for (const word of lesson.words ?? []) {
          const key = "female:" + word.hanzi;
          // Do not use the general course resolver here: its other-track
          // fallbacks do not carry pronunciation or even lesson provenance.
          const raw = Object.hasOwn(manifest, key) ? manifest[key]
            : Object.hasOwn(manifest, word.hanzi) ? manifest[word.hanzi] : null;
          if (raw) entries.push({ hanzi: word.hanzi, pinyin: word.pinyin, url: directVocabularyPlaybackUrl(raw) });
        }
      }
    }
    taughtWordRecordings = indexTaughtVocabularyRecordings(entries);
  }
  return taughtWordRecordings;
}
export function resolveStoredVocabularyPlayback(
  item: Pick<CourseVocabularyRecord, "hanzi" | "pinyin" | "audioUrl">,
): string | null {
  if (item.audioUrl) return directVocabularyPlaybackUrl(item.audioUrl);

  return getTaughtWordRecordings().get(item.hanzi)?.get(normalizeVocabularyReading(item.pinyin)) ?? null;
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

export function buildSupplementalVocabularyEntries(
  source: readonly SupplementalVocabularyItem[] = supplementalVocabulary,
): CourseVocabularyRecord[] {
  return source.map((entry, orderIndex) => {
    const audioUrl = directVocabularyPlaybackUrl(entry.audio.recording);
    const key = supplementalRecordingObjectKey(audioUrl);
    if (key && !isPlayableAudioKey(key)) {
      throw new Error(`Unrecognized supplemental vocabulary audio key for ${entry.hanzi}`);
    }
    return {
      // The reading is part of the identity; a classification correction does
      // not create a new learner card. A changed recording never changes its ID.
      id: `supplemental:hsk:${entry.hanzi.normalize("NFC")}:${normalizeVocabularyReading(entry.pinyin)}`,
      hskLevel: entry.hskLevel,
      hanzi: entry.hanzi,
      pinyin: entry.pinyin,
      english: entry.english,
      partOfSpeech: entry.partOfSpeech,
      exampleHanzi: entry.example?.hanzi ?? null,
      examplePinyin: entry.example?.pinyin ?? null,
      exampleEnglish: entry.example?.english ?? null,
      audioUrl,
      trackId: null,
      lessonNumber: null,
      lessonSlug: null,
      lessonTitle: null,
      orderIndex,
    };
  });
}

export function buildVocabularyPreviewEntries(trackId?: CourseTrackId, lessonNumber?: number): CourseVocabularyRecord[] {
  const taught = buildCourseVocabularyEntries(trackId, lessonNumber);
  return trackId === undefined && lessonNumber === undefined
    ? [...taught, ...buildSupplementalVocabularyEntries()]
    : taught;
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
