import { createHash } from "node:crypto";
import type { CourseVocabularyRecord } from "./course-vocabulary";
import type { SupplementalVocabularyItem } from "./supplemental-vocabulary";
import { vocabularyReadingKey } from "./vocabulary-reading";

type InsertRecord = Omit<CourseVocabularyRecord, "lessonTitle">;
type ExistingRecord = InsertRecord & { archivedAt: Date | null };

function dataFields(record: CourseVocabularyRecord | ExistingRecord): InsertRecord {
  // Deliberate allowlist: never include learner relations or timestamps.
  const { id, hskLevel, hanzi, pinyin, english, partOfSpeech, exampleHanzi,
    examplePinyin, exampleEnglish, audioUrl, trackId, lessonNumber, lessonSlug, orderIndex } = record;
  return { id, hskLevel, hanzi, pinyin, english, partOfSpeech, exampleHanzi,
    examplePinyin, exampleEnglish, audioUrl, trackId, lessonNumber, lessonSlug, orderIndex };
}

export function supplementalSyncSelection(
  complete: readonly CourseVocabularyRecord[],
  manifest: readonly SupplementalVocabularyItem[],
  kind?: SupplementalVocabularyItem["audio"]["verification"],
): readonly CourseVocabularyRecord[] {
  if (complete.length !== manifest.length) throw new Error("Supplemental selection length mismatch");
  return kind ? complete.filter((_, index) => manifest[index].audio.verification === kind) : complete;
}

export function planSupplementalVocabularyInserts(
  candidates: readonly CourseVocabularyRecord[],
  existing: readonly ExistingRecord[],
  taught: readonly CourseVocabularyRecord[],
): CourseVocabularyRecord[] {
  const byId = new Map(existing.map(row => [row.id, row]));
  const coveredReadings = new Map<string, string[]>();
  for (const row of [...taught, ...existing.filter(row => row.archivedAt === null)]) {
    // Elementary is a different syllabus; HSK-level scopes already exclude it.
    if (row.trackId === "elementary-1") continue;
    const key = vocabularyReadingKey(row.hanzi, row.pinyin);
    const ids = coveredReadings.get(key) ?? [];
    ids.push(row.id);
    coveredReadings.set(key, ids);
  }

  return candidates.filter(candidate => {
    if (candidate.trackId !== null || candidate.lessonNumber !== null || candidate.lessonSlug !== null || !candidate.audioUrl) {
      throw new Error(`${candidate.id}: not an unassigned supplemental card with a recording`);
    }
    const current = byId.get(candidate.id);
    if (current && (current.archivedAt !== null || JSON.stringify(dataFields(current)) !== JSON.stringify(dataFields(candidate)))) {
      throw new Error(`${candidate.id}: existing record conflicts; no rows changed`);
    }
    const coveredBy = coveredReadings.get(vocabularyReadingKey(candidate.hanzi, candidate.pinyin)) ?? [];
    if (coveredBy.some(id => id !== candidate.id)) {
      throw new Error(`${candidate.id}: exact reading already covered by ${coveredBy.find(id => id !== candidate.id)}; no rows changed`);
    }
    return !current;
  });
}

export function supplementalVocabularyInsertData(record: CourseVocabularyRecord): InsertRecord {
  return dataFields(record);
}


// Content-addressed media must match the full approved MP3, not just its prefix.
export async function requireSupplementalMp3Digest(response: Response, expected: string): Promise<void> {
  const reader = response.body?.getReader();
  try {
    if (!reader || response.status !== 200 || !/^audio\//i.test(response.headers.get("content-type") ?? "")) {
      throw new Error("Expected a complete published audio response");
    }
    const hash = createHash("sha256");
    const head = new Uint8Array(3);
    let bytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (bytes < head.length) head.set(value.subarray(0, head.length - bytes), bytes);
      bytes += value.length;
      if (bytes > 4_000_000) throw new Error("Published audio exceeded its allowed size");
      hash.update(value);
    }
    const mp3 = head[0] === 73 && head[1] === 68 && head[2] === 51
      || head[0] === 255 && (head[1] & 224) === 224;
    if (!mp3 || bytes < 100) throw new Error("Published file is not a complete MP3");
    if (hash.digest("hex") !== expected) throw new Error("Published audio digest did not match the reviewed recording");
  } finally {
    await reader?.cancel();
  }
}
