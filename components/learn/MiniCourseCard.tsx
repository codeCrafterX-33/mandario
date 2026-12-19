import Link from "next/link";
import type { ReactNode } from "react";
import type { miniCourses } from "@/lib/mini-course-catalog";

export function MiniCourseCard({ course, progress }: {
  course: (typeof miniCourses)[number];
  progress?: ReactNode;
}) {
  return (
    <article className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-ink/15 bg-paper p-5 sm:p-7">
      <div>
        <h3 className="font-serif text-2xl text-ink">{course.title}</h3>
        <p className="mt-1">{course.description}</p>
        {progress}
      </div>
      <Link className="learn-action" href={`/learn/mini-courses/${course.id}`}>Open {course.title} →</Link>
    </article>
  );
}

export function MiniCourseCardProgress({ course, completed }: {
  course: (typeof miniCourses)[number];
  completed: readonly string[] | undefined;
}) {
  const saved = new Set(completed);
  const count = course.chapters.filter(({ id }) => saved.has(id)).length;
  return <p className="mt-2 text-sm font-semibold text-vermilion-700">{count} of {course.chapters.length} stamps</p>;
}
