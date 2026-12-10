import elementaryAudioManifest from "@/content/course/elementary-1/audio-manifest.json";
import hsk1AudioManifest from "@/content/course/hsk-1/audio-manifest.json";
import hsk2AudioManifest from "@/content/course/hsk-2/audio-manifest.json";
import hsk3AudioManifest from "@/content/course/hsk-3/audio-manifest.json";
import hsk4AudioManifest from "@/content/course/hsk-4/audio-manifest.json";
import hsk5AudioManifest from "@/content/course/hsk-5/audio-manifest.json";
import hsk6AudioManifest from "@/content/course/hsk-6/audio-manifest.json";
import { hskTrackIds, type CourseTrackId } from "./chinese-course-types";

export type CourseVoiceRole = "female" | "male";

const manifestsByTrack: Record<CourseTrackId, Record<string, string>> = {
  "elementary-1": elementaryAudioManifest,
  "hsk-1": hsk1AudioManifest,
  "hsk-2": hsk2AudioManifest,
  "hsk-3": hsk3AudioManifest,
  "hsk-4": hsk4AudioManifest,
  "hsk-5": hsk5AudioManifest,
  "hsk-6": hsk6AudioManifest,
};

export function resolveCourseAudioUrl(
  text: string,
  role: CourseVoiceRole = "female",
  trackId?: CourseTrackId,
): string | null {
  const clean = text.trim();
  if (!clean) return null;
  const roleKey = `${role}:${clean}`;
  const index = hskTrackIds.findIndex(id => id === trackId);
  const fallbackTracks: CourseTrackId[] = index < 0
    ? ["elementary-1", "hsk-1"]
    : [...hskTrackIds.slice(0, index + 1).reverse(), "elementary-1"];
  for (const id of fallbackTracks) {
    const manifest = manifestsByTrack[id];
    if (manifest[roleKey]) return manifest[roleKey];
    if (manifest[`female:${clean}`]) return manifest[`female:${clean}`];
    if (manifest[clean]) return manifest[clean];
  }
  return null;
}
