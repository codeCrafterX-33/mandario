import elementaryAudioManifest from "@/content/course/elementary-1/audio-manifest.json";
import hsk1AudioManifest from "@/content/course/hsk-1/audio-manifest.json";
import hsk2AudioManifest from "@/content/course/hsk-2/audio-manifest.json";
import hsk3AudioManifest from "@/content/course/hsk-3/audio-manifest.json";
import hsk4AudioManifest from "@/content/course/hsk-4/audio-manifest.json";
import type { CourseTrackId } from "./chinese-course";

export type CourseVoiceRole = "female" | "male";

const hsk4Manifest = hsk4AudioManifest as Record<string, string>;
const hsk3Manifest = hsk3AudioManifest as Record<string, string>;
const hsk2Manifest = hsk2AudioManifest as Record<string, string>;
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
    trackId === "hsk-4"
      ? [hsk4Manifest, hsk3Manifest, hsk2Manifest, hsk1Manifest, elementaryManifest]
      : trackId === "hsk-3"
      ? [hsk3Manifest, hsk2Manifest, hsk1Manifest, elementaryManifest]
      : trackId === "hsk-2"
      ? [hsk2Manifest, hsk1Manifest, elementaryManifest]
      : trackId === "hsk-1"
      ? [hsk1Manifest, elementaryManifest]
      : [elementaryManifest, hsk1Manifest];
  for (const manifest of manifests) {
    if (manifest[roleKey]) return manifest[roleKey];
    if (manifest[`female:${clean}`]) return manifest[`female:${clean}`];
    if (manifest[clean]) return manifest[clean];
  }
  return null;
}
