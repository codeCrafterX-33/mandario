import elementaryAudioManifest from "@/content/course/elementary-1/audio-manifest.json";
import hsk1AudioManifest from "@/content/course/hsk-1/audio-manifest.json";
import type { CourseTrackId } from "./chinese-course";

export type CourseVoiceRole = "female" | "male";

const hsk1Manifest = hsk1AudioManifest as Record<string, string>;
const elementaryManifest = elementaryAudioManifest as Record<string, string>;

export function resolveCourseAudioUrl(
  text: string,
  role: CourseVoiceRole = "female",
  trackId?: CourseTrackId,
): string | null {
  const clean = text.trim();
  if (!clean) return null;
  const roleKey = `${role}:${clean}`;
  const manifests =
    trackId === "hsk-1"
      ? [hsk1Manifest, elementaryManifest]
      : [elementaryManifest, hsk1Manifest];
  for (const manifest of manifests) {
    if (manifest[roleKey]) return manifest[roleKey];
    if (manifest[`female:${clean}`]) return manifest[`female:${clean}`];
    if (manifest[clean]) return manifest[clean];
  }
  return null;
}
