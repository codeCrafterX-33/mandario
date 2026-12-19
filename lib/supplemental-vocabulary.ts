import staticRecordings from "../content/course/supplemental-static-recordings.json" with { type: "json" };
import data from "../content/course/supplemental-vocabulary.json" with { type: "json" };
import { normalizeVocabularyReading, vocabularyReadingKey } from "./vocabulary-reading";

export type SupplementalVocabularyItem = {
  hskLevel: number;
  hanzi: string;
  pinyin: string;
  english: string;
  partOfSpeech: string;
  audio: {
    hanzi: string;
    pinyin: string;
    recording: string;
    sha256?: string;
    verification: "reused" | "generated";
  };
  example?: { hanzi: string; pinyin: string; english: string };
};

const supplementalKey = /^vocabulary\/supplemental\/[a-f0-9]{64}\.mp3$/;
const audioPath = "/api/audio/vocabulary?key=";
const staticMiniCourseRecording = /^\/mini-courses\/[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+\.mp3$/;
export function isSupplementalStaticRecording(url: string): boolean {
  return staticMiniCourseRecording.test(url);
}
function matchesStaticSource(hanzi: string, pinyin: string, url: string, digest: unknown) {
  return isSupplementalStaticRecording(url) && typeof digest === "string" && /^[a-f0-9]{64}$/.test(digest)
    && staticRecordings.some(source => source.recording === url && source.hanzi === hanzi && source.sha256 === digest
      && normalizeVocabularyReading(source.pinyin) === normalizeVocabularyReading(pinyin));
}
const cloudinaryAudio = /^https:\/\/res\.cloudinary\.com\/dt4lwkxz4\/video\/upload\/v[0-9]+\/mandario\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.mp3$/;

export function supplementalRecordingObjectKey(recording: string): string | null {
  if (!recording.startsWith(audioPath)) return null;
  try {
    const key = decodeURIComponent(recording.slice(audioPath.length));
    return /^[a-z0-9/_-]+\.mp3$/.test(key) && recording === audioPath + encodeURIComponent(key) ? key : null;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function nonempty(value: unknown): value is string {
  return typeof value === "string" && !!value.trim() && value === value.trim();
}

function isPinyin(value: unknown): value is string {
  // Neutral syllables do not require an accent. Lexical tones must be
  // diacritics, not tone numbers; the verification step checks correctness.
  return nonempty(value) && /^[a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜêńňǹḿ\s'’\u02bc-]+$/iu.test(value.normalize("NFC"))
    && /[a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜêńňǹḿ]/iu.test(value.normalize("NFC"));
}

export function parseSupplementalVocabulary(source: unknown): SupplementalVocabularyItem[] {
  if (!Array.isArray(source)) throw new Error("Supplemental vocabulary must be an array");
  const readings = new Set<string>();
  const recordings = new Set<string>();
  return source.map((value, index) => {
    const prefix = `Supplemental vocabulary entry ${index + 1}`;
    if (
      !isRecord(value) || typeof value.hskLevel !== "number" ||
      !Number.isInteger(value.hskLevel) || value.hskLevel < 1 || value.hskLevel > 6 ||
      !nonempty(value.hanzi) || !/\p{Script=Han}/u.test(value.hanzi) ||
      !isPinyin(value.pinyin) || !nonempty(value.english) || !nonempty(value.partOfSpeech)
    ) throw new Error(`${prefix}: missing or invalid vocabulary metadata`);
    const { hanzi, pinyin, audio, example } = value;
    if (
      !isRecord(audio) || audio.hanzi !== hanzi || !isPinyin(audio.pinyin) ||
      normalizeVocabularyReading(audio.pinyin) !== normalizeVocabularyReading(pinyin)
    ) throw new Error(`${prefix}: audio must match the full headword and exact reading`);
    if (
      !nonempty(audio.recording) ||
      !(audio.verification === "reused" || audio.verification === "generated") ||
      !(cloudinaryAudio.test(audio.recording) || supplementalRecordingObjectKey(audio.recording)
        || (audio.verification === "reused" && matchesStaticSource(hanzi, pinyin, audio.recording, audio.sha256)))
    ) throw new Error(`${prefix}: expected a verified project recording reference`);
    if (example !== undefined && (!isRecord(example) || !nonempty(example.hanzi) ||
      !nonempty(example.pinyin) || !nonempty(example.english))) throw new Error(`${prefix}: incomplete example`);
    const reading = vocabularyReadingKey(hanzi, pinyin);
    if (readings.has(reading)) throw new Error(`${prefix}: duplicate headword and reading`);
    if (recordings.has(audio.recording)) throw new Error(`${prefix}: recording assigned to different headwords or readings`);
    readings.add(reading);
    recordings.add(audio.recording);
    return value as SupplementalVocabularyItem;
  });
}

export const supplementalVocabulary = parseSupplementalVocabulary(data);
export const supplementalVocabularyObjectKeys = supplementalVocabulary.flatMap(({ audio }) => {
  const key = supplementalRecordingObjectKey(audio.recording);
  return key && supplementalKey.test(key) ? [key] : [];
});
