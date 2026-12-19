import { manifestsByTrack } from "./course-audio";
import miniCourseAudio from "../content/course/mini-courses/chinese-numbers-audio.json" with { type: "json" };
import characters from "./r2-character-recordings.json" with { type: "json" };
import objects from "./r2-vocabulary-objects.json" with { type: "json" };
import migrated from "./r2-existing-audio-objects.json" with { type: "json" };

export function vocabularyObjectKey(recording: string): string | undefined {
  if (Object.hasOwn(miniCourseAudio, recording)) return (miniCourseAudio as Record<string, string>)[recording];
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


const courseKeys = new Set<string>();
for (const [track, manifest] of Object.entries(manifestsByTrack)) {
  for (const recording of Object.values(manifest)) {
    const key = recording.match(/^\/api\/audio\/vocabulary\?key=(course%2F[\w-]+%2F[a-f0-9]{64}\.mp3)$/)?.[1];
    if (key?.startsWith(`course%2F${track}%2F`)) courseKeys.add(decodeURIComponent(key));
  }
}

export function isCourseAudioKey(key: string): boolean {
  return courseKeys.has(key);
}

const playableKeys = new Set([
  ...courseKeys,
  ...Object.values(miniCourseAudio),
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
