import { audioObjectPlaybackUrl, vocabularyPlaybackUrl } from "./r2-vocabulary";
import recordings from "./character-recordings.json" with { type: "json" };

import candidates from "./r2-character-recordings.json" with { type: "json" };

// The same glyph may have different pronunciations in different lessons.
export function characterRecording(hanzi: string, pinyin: string): string | undefined {
  const reading = pinyin.normalize("NFC").replace(/\s/g, "").toLowerCase();
  const key = hanzi + "|" + reading;
  if (Object.hasOwn(recordings, key)) return vocabularyPlaybackUrl(recordings[key as keyof typeof recordings]);
  const object = (candidates as Record<string, string>)[key];
  return object ? audioObjectPlaybackUrl(object) : undefined;
}
