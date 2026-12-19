import { manifestsByTrack } from "../lib/course-audio";
import { isPlayableAudioKey } from "../lib/r2-vocabulary-allowlist";
import { vocabularyObjectKey } from "../lib/r2-vocabulary";
import type { CourseTrackId } from "../lib/chinese-course-types";

// A storage directory is not a pronunciation or ownership check. The app
// deliberately lets course manifests reuse the same checked-in recording.
// Reject a key unless the app can actually serve it; for a specific track,
// require an explicit binding in that track's manifest.
function reference(url: string): string | null {
  if (url.startsWith("/api/audio/vocabulary?")) {
    const q = new URL(url, "https://mandario.test").searchParams, key = q.get("key"), clip = q.get("clip");
    if (key && !clip && [...q].length === 1) return isPlayableAudioKey(key) ? "r2:"+key : null;
    if (clip && !key && [...q].length === 1 && clip.startsWith("https://")) return reference(clip);
    return null;
  }
  if (!/^https:\/\/res\.cloudinary\.com\/[^/]+\/video\/upload\/[^?#]+\.mp3$/.test(url)) return null;
  const key = vocabularyObjectKey(url);
  return key ? (isPlayableAudioKey(key) ? "r2:"+key : null) : url;
}
const bound = new Map<string,Set<string>>();
export function isPublishedCourseAudio(url: string | null | undefined, track?: string): boolean {
  if (!url) return false;
  const record = reference(url);
  if (!record) return false;
  if (!track) return true;
  if (!Object.hasOwn(manifestsByTrack,track)) return false;
  if (!bound.has(track)) {
    const refs = Object.values(manifestsByTrack[track as CourseTrackId]).map(reference).filter((x): x is string=>x!==null);
    bound.set(track,new Set(refs));
  }
  return bound.get(track)!.has(record);
}
