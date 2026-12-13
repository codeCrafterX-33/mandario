import type { MobileBootstrapResponse } from "@/api/types";

export type LessonTrack = "elementary-1" | `hsk-${1 | 2 | 3 | 4 | 5 | 6}`;
export type StudyScope = LessonTrack | "hsk";
type Catalog = readonly { id: string; lessons: readonly { slug: string }[] }[];

export function isLessonTrack(track: unknown): track is LessonTrack {
  return typeof track === "string" && /^(?:elementary-1|hsk-[1-6])$/.test(track);
}

function inScope(track: string | undefined, scope?: StudyScope) {
  return !scope || (scope === "hsk" ? track?.startsWith("hsk-") : track === scope);
}

function trackForLesson(tracks: Catalog | undefined, slug: string) {
  return tracks?.find(item => item.lessons.some(lesson => lesson.slug === slug))?.id;
}

export const courseChooserTracks = ["elementary-1", "hsk"] as const;

export function courseLibraryDestination(track: unknown, unit: unknown) {
  if (track === "hsk") return "/learn/levels" as const;
  if (!isLessonTrack(track)) return undefined;
  return {
    pathname: "/learn/books" as const,
    params: { track, ...(typeof unit === "string" && /^\d+$/.test(unit) ? { unit } : {}) },
  };
}

export function bookshelfParent(track: LessonTrack) {
  return track === "elementary-1" ? "/(tabs)/learn" : "/learn/levels";
}

const hskTracks = ["hsk-1", "hsk-2", "hsk-3", "hsk-4", "hsk-5", "hsk-6"] as const;

export function buildHskVolumes(tracks: ReadonlyArray<{ id: string; lessonCount: number; totalLessons?: number; subtitle?: string }>) {
  return hskTracks.map((slug) => {
    const track = tracks.find(({ id }) => id === slug);
    const ready = track?.lessonCount;
    return { slug, subtitle: track?.subtitle, volume: { ready, total: track?.totalLessons ?? ready } };
  });
}

// Only translate the destinations emitted by course-resume and study-next-progress.
// Never forward an arbitrary server URL or query string to Expo Router.
export function studyDestination(href?: string, scope?: StudyScope, tracks?: Catalog) {
  if (typeof href !== "string" || href.length > 2048) return;
  const lesson = /^\/learn\/([a-zA-Z0-9_-]+)(?:\?activity=([a-zA-Z0-9_-]+))?$/.exec(href);
  if (lesson && !["levels", "books", "characters", "quick-review", "listening", "placement", "revision"].includes(lesson[1])) {
    if (scope && !inScope(trackForLesson(tracks, lesson[1]), scope)) return;
    return {
      pathname: "/learn/[slug]" as const,
      params: { slug: lesson[1], ...(lesson[2] && { activity: lesson[2] }) },
    };
  }
  const listening = /^\/learn\/hsk\/listening\?track=(hsk-[1-6])(?:&episode=([1-9]\d*))?$/.exec(href);
  if (listening && inScope(listening[1], scope)) return {
    pathname: "/learn/hsk/listening" as const,
    params: { track: listening[1], ...(listening[2] && { episode: listening[2] }) },
  };
  const vocabulary = /^\/vocabulary\?due=1(?:&track=(hsk-[1-6]|elementary-1))?$/.exec(href);
  if (vocabulary && inScope(vocabulary[1], scope)) return {
    pathname: "/(tabs)/vocabulary" as const,
    params: { due: "1", ...(vocabulary[1] && { track: vocabulary[1] }) },
  };
}

// The last course lesson and the latest activity can differ (e.g. a due review).
export function shelfResume(
  overview: { courseAction?: { href: string }; nextAction: { href: string } } | undefined,
  tracks: Catalog | undefined,
  scope?: StudyScope,
) {
  const target = studyDestination((overview?.courseAction ?? overview?.nextAction)?.href);
  if (target?.pathname !== "/learn/[slug]") return;
  const track = trackForLesson(tracks, target.params.slug);
  if (!isLessonTrack(track) || !inScope(track, scope)) return;
  return { track, ...target.params };
}

// Last studied is a visit, not necessarily the next lesson the shelf opens on.
export function shelfLastStudied(
  overview: MobileBootstrapResponse | undefined,
  tracks: Catalog | undefined,
  scope?: StudyScope,
): { track: LessonTrack; slug?: string } | undefined {
  if (!overview?.authenticated || overview.previewMode) return;
  const slug = overview.lastLessonSlug;
  if (slug !== undefined) {
    if (!slug) return;
    const track = trackForLesson(tracks, slug);
    if (isLessonTrack(track) && inScope(track, scope)) return { track, slug };
    return;
  }

  // Older servers expose only the action. Continue/Review point at an actual
  // visit (even with zero stamps); Start next only identifies the same track.
  const target = shelfResume(overview, tracks, scope);
  if (!target) return;
  const action = (overview.courseAction ?? overview.nextAction)?.action;
  if (action === "Continue lesson" || action === "Review lesson") return { track: target.track, slug: target.slug };
  if (action === "Start next lesson") return { track: target.track };
}
