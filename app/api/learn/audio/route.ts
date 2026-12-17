import { audioObjectPlaybackUrl, isPlayableAudioKey, vocabularyPlaybackUrl } from "@/lib/r2-vocabulary";
import { auth } from "@clerk/nextjs/server";
import { isCourseTrackId } from "@/lib/chinese-course-types";
import { resolveCourseAudioUrl } from "@/lib/course-audio";
import { COURSE_AUDIO_TEXT_LIMIT } from "@/lib/course-audio-request";
import { isClerkConfigured } from "@/lib/env-flags";

const noStore = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  if (!isClerkConfigured()) return new Response(null, { status: 503, headers: noStore });
  if (!(await auth()).userId) return new Response(null, { status: 401, headers: noStore });

  const query = new URL(request.url).searchParams;
  const text = query.get("text")?.trim();
  const role = query.get("role") ?? "female";
  const track = query.get("track");
  if (!text || text.length > COURSE_AUDIO_TEXT_LIMIT ||
      (role !== "female" && role !== "male") ||
      (track !== null && !isCourseTrackId(track))) {
    return new Response(null, { status: 400, headers: noStore });
  }

  // Redirect the native player to the existing recording instead of proxying the
  // file. On a miss, AudioPromptPlayer uses the device’s Mandarin voice.
  const recording = resolveCourseAudioUrl(text, role, isCourseTrackId(track) ? track : undefined);
  if (!recording) return new Response(null, { status: 404, headers: noStore });

  const respond = (location: string) => query.get("format") === "url"
    ? Response.json({ url: location }, { headers: noStore })
    : new Response(null, { status: 307, headers: { ...noStore, Location: location } });
  const url = new URL(recording, "https://mandario.invalid");
  if (url.origin === "https://mandario.invalid" && url.pathname.startsWith("/audio/")) {
    if (!url.search) url.searchParams.set("v", "2");
    return respond(url.pathname + url.search);
  }
  if (url.origin === "https://mandario.invalid" && url.pathname === "/api/audio/vocabulary") {
    const key = url.searchParams.get("key");
    if (key && /^course\/elementary-1\/[a-f0-9]{64}\.mp3$/.test(key) && isPlayableAudioKey(key)) {
      return respond(audioObjectPlaybackUrl(key));
    }
  }
  if (!recording.startsWith("https://") || url.protocol !== "https:") {
    return new Response(null, { status: 404, headers: noStore });
  }
  return respond(vocabularyPlaybackUrl(url.href));
}
