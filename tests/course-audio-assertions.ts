import { isPlayableAudioKey } from "../lib/r2-vocabulary";

export function isPublishedCourseAudio(url: string | null | undefined, track?: string): boolean {
  if (!url) return false;
  if (url.startsWith("/api/audio/vocabulary?")) {
    const query = new URL(url, "https://mandario.test").searchParams;
    const key = query.get("key");
    if (key) {
      const match = /^course\/([\w-]+)\/[a-f0-9]{64}\.mp3$/.exec(key);
      return Boolean(match && (!track || match[1] === track) && isPlayableAudioKey(key));
    }
    return isPublishedCourseAudio(query.get("clip"), track);
  }
  return /^https:\/\/res\.cloudinary\.com\/[^/]+\/video\/upload\/.+\.mp3$/.test(url)
    && (!track || url.includes("/course-audio/" + track + "/"));
}
