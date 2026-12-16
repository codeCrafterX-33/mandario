import characters from "./r2-character-recordings.json" with { type: "json" };
import objects from "./r2-vocabulary-objects.json" with { type: "json" };
import migrated from "./r2-existing-audio-objects.json" with { type: "json" };

export function vocabularyObjectKey(recording: string): string | undefined {
  if (Object.hasOwn(migrated, recording)) return (migrated as Record<string, string>)[recording];
  const id = recording.match(/^https:\/\/res\.cloudinary\.com\/dt4lwkxz4\/video\/upload\/v\d+\/mandario\/course-audio\/(?:hsk-[1-6]\/)?word-gemini-([a-f0-9]{24})\.mp3$/)?.[1];
  if (id && Object.hasOwn(objects, id)) {
    return `vocabulary/${id}${objects[id as keyof typeof objects]}.mp3`;
  }
}

export function vocabularyPlaybackUrl(recording: string): string {
  return vocabularyObjectKey(recording)
    ? "/api/audio/vocabulary?" + new URLSearchParams({ clip: recording })
    : recording;
}


const playableKeys = new Set([
  ...Object.entries(objects).map(([prefix, suffix]) => `vocabulary/${prefix}${suffix}.mp3`),
  ...Object.values(migrated),
  ...Object.values(characters),
]);

export function isPlayableAudioKey(key: string): boolean {
  return playableKeys.has(key);
}

export function audioObjectPlaybackUrl(key: string): string {
  return "/api/audio/vocabulary?" + new URLSearchParams({ key });
}

export function directVocabularyPlaybackUrl(recording: string): string {
  const key = vocabularyObjectKey(recording);
  return key ? audioObjectPlaybackUrl(key) : recording;
}
