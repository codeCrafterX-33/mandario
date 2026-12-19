// Server-side validation of opaque media keys. Keep catalogue and course
// manifests out of the URL formatter shared with native Character Lab.
import { supplementalVocabularyObjectKeys } from "./supplemental-vocabulary";
import { manifestsByTrack } from "./course-audio";
import miniCourseAudio from "../content/course/mini-courses/chinese-numbers-audio.json" with { type: "json" };
import characters from "./r2-character-recordings.json" with { type: "json" };
import objects from "./r2-vocabulary-objects.json" with { type: "json" };
import migrated from "./r2-existing-audio-objects.json" with { type: "json" };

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
  ...supplementalVocabularyObjectKeys,
  ...Object.values(miniCourseAudio),
  ...Object.entries(objects).map(([prefix, suffix]) => `vocabulary/${prefix}${suffix}.mp3`),
  ...Object.values(migrated),
  ...Object.values(characters),
]);

export function isPlayableAudioKey(key: string): boolean {
  return playableKeys.has(key);
}
