import Link from "next/link";
import { MiniCourseShelf } from "@/components/learn/MiniCourseCard";
import { getLearningProgressUserId } from "@/lib/clerk-user-sync";
import { miniCourses, miniCourseProgressSlug } from "@/lib/mini-course-catalog";
import { prismadb } from "@/lib/prismadb";
import "@/components/learn/course-library.css";
import "@/components/learn/learn.css";

export const metadata = {
  title: "Mini-courses · Learn Chinese",
  description: "Browse Mandario’s focused Mandarin mini-courses and see your saved stamps.",
};

export default async function MiniCoursesPage() {
  const progress = await (async () => {
    const userId = await getLearningProgressUserId();
    if (!userId) return null;
    const rows = await prismadb.courseLessonProgress.findMany({
      where: { userId, lessonSlug: { in: miniCourses.map(({ id }) => miniCourseProgressSlug(id)) } },
      select: { lessonSlug: true, completedSteps: true },
    });
    return Object.fromEntries(rows.map(({ lessonSlug, completedSteps }) => [lessonSlug, completedSteps]));
  })().catch(() => null);

  return (
    <main className="lib-stage">
      <div className="lib-wrap">
        <Link href="/learn" className="lib-back-link">← Learn Chinese</Link>
        <header className="lib-header mt-6">
          <h1>Mini-courses</h1>
          <p>Practise a focused Mandarin topic at your own pace.</p>
        </header>
        <section aria-labelledby="available-mini-courses">
          <h2 id="available-mini-courses" className="sr-only">Available mini-courses</h2>
          <MiniCourseShelf progress={progress} />
        </section>
      </div>
    </main>
  );
}
