import { normalizeVocabularyReading } from "./vocabulary-reading";
type Evidence = { hanzi: string; pinyin: string; url: string };
/** Index only recordings explicitly named by the same track that supplies a
 * word's reading. A single audio object cannot prove two conflicting readings. */
export function indexTaughtVocabularyRecordings(evidence: readonly Evidence[]): Map<string, Map<string, string>> {
  const bindings = new Map<string, Set<string>>();
  for (const e of evidence) {
    const key = JSON.stringify([e.hanzi, normalizeVocabularyReading(e.pinyin)]);
    const set = bindings.get(e.url) ?? new Set<string>();
    set.add(key);
    bindings.set(e.url, set);
  }
  const recordings = new Map<string, Map<string, string>>();
  for (const e of evidence) {
    if (bindings.get(e.url)?.size !== 1) continue;
    const readings = recordings.get(e.hanzi) ?? new Map<string, string>();
    const reading = normalizeVocabularyReading(e.pinyin);
    if (!readings.has(reading)) readings.set(reading, e.url);
    recordings.set(e.hanzi, readings);
  }
  return recordings;
}
