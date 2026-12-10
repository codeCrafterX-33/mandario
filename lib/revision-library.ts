import { redirect } from "next/navigation";
import { courseTrackList, type CourseTrackId } from "@/lib/chinese-course";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { isClerkConfigured } from "@/lib/env-flags";

export const revisionLibraryPath = "/learn/revision";

export const revisionSeries = [
  {
    id: "comprehensive",
    title: "Comprehensive",
    chineseTitle: "发展汉语",
    description: "Elementary Comprehensive I",
    tracks: courseTrackList.filter(track => track.id === "elementary-1"),
  },
  {
    id: "mandario",
    title: "Mandario",
    chineseTitle: "实用汉语",
    description: "Mandario HSK 1–4",
    tracks: courseTrackList.filter(track => track.id !== "elementary-1"),
  },
];

export function revisionTrackPath(trackId: CourseTrackId) {
  const series = trackId === "elementary-1" ? "comprehensive" : "mandario";
  return `${revisionLibraryPath}/${series}/${trackId}`;
}

export async function requireRevisionAccess(path: string) {
  if (!isClerkConfigured()) return;
  const userId = await syncCurrentClerkUser();
  if (!userId) redirect(`/sign-in?redirect_url=${encodeURIComponent(path)}`);
  if (!(await canAccessLearningLibrary(userId))) redirect("/profile");
}
