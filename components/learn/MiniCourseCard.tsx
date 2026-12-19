"use client";

import Link from "next/link";
import { useState } from "react";
import { categoryNames, miniCourseShelf, type MiniCourseCategory } from "@/lib/mini-course-catalog";
import { CourseMasteryStamp } from "./CourseMasteryStamp";

export function MiniCourseShelf({ progress }: { progress?: Record<string, readonly string[]> | null }) {
  const [category, setCategory] = useState<MiniCourseCategory>("Foundations");
  const { available, planned, masteredCount } = miniCourseShelf(category, progress);
  return (
    <div className="mt-4 space-y-5">
      {progress && <p className="text-sm font-semibold text-vermilion-700">
        {masteredCount} {masteredCount === 1 ? "course" : "courses"} mastered
      </p>}
      <div role="group" aria-label="Mini-course categories" className="flex flex-wrap gap-2">
        {categoryNames.map(name => (
          <button key={name} type="button" aria-pressed={category === name} onClick={() => setCategory(name)}
            className="min-h-11 rounded-full border border-ink/30 bg-paper px-4 text-sm font-semibold text-ink hover:border-vermilion-700 aria-pressed:border-vermilion-700 aria-pressed:bg-vermilion-700 aria-pressed:text-white">
            {name}
          </button>
        ))}
      </div>
      <div aria-live="polite" className="space-y-5">
        {available.map(({ course, stamps, mastered }) => (
          <article key={course.id} className="learn-panel flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-serif text-2xl text-ink">{course.title}</h3>
              <p className="mt-1">{course.description}</p>
              {progress && <p className="mt-2 text-sm font-semibold text-vermilion-700">{stamps.length} of {course.chapters.length} chapter stamps</p>}
            </div>
            {mastered && <CourseMasteryStamp title={course.title} />}
            <Link className="learn-action" href={`/learn/mini-courses/${course.id}`}>Open {course.title} →</Link>
          </article>
        ))}
        {planned.length > 0 && <section className="learn-panel">
          <h3 className="font-serif text-2xl">Planned for {category}</h3>
          <ul className="mt-2 divide-y divide-ink/15">
            {planned.map(title => <li key={title} className="py-3">{title}</li>)}
          </ul>
        </section>}
      </div>
    </div>
  );
}
