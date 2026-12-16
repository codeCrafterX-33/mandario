import { vocabularyPlaybackUrl } from "./r2-vocabulary";
import recordings from "./character-recordings.json" with { type: "json" };

// The same glyph may have different pronunciations in different lessons.
export function characterRecording(hanzi: string, pinyin: string): string | undefined {
  const reading = pinyin.normalize("NFC").replace(/\s/g, "").toLowerCase();
  const key = hanzi + "|" + reading;
  return Object.hasOwn(recordings, key) ? vocabularyPlaybackUrl(recordings[key as keyof typeof recordings]) : undefined;
}
