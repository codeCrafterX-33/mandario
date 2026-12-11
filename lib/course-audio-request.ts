import type { CourseTrackId } from "./chinese-course-types";

export type CourseVoiceRole = "female" | "male";

export const COURSE_AUDIO_TEXT_LIMIT = 512;

/** This module is safe to import from clients; it never imports recording manifests. */
export function courseAudioPlaybackUrl(
  text: string,
  role: CourseVoiceRole = "female",
  trackId?: CourseTrackId,
): string | null {
  const clean = text.trim();
  if (!clean || clean.length > COURSE_AUDIO_TEXT_LIMIT) return null;
  const query = new URLSearchParams({ text: clean, role });
  if (trackId) query.set("track", trackId);
  return `/api/learn/audio?${query}`;
}
