import Link from "next/link";
import chapters from "@/content/course/mini-courses/chinese-numbers.json";
import { ChapterExamples } from "./ChapterExamples";
import { ChapterPractice } from "./ChapterPractice";
import { RubyText } from "@/components/learn/steps/shared";
import { CoursePinyin } from "./CoursePinyin";
import { NumbersLaoshi } from "./NumbersLaoshi";
import { MiniCourseMasteredMark, MiniCourseProgress, MiniCourseStampCount } from "@/components/learn/MiniCourseProgress";
import { readMiniCourseProgress } from "@/lib/read-mini-course-progress";
import "@/components/learn/learn.css";
import "@/components/learn/course-library.css";

export const metadata = {
  title: "Chinese Numbers · Learn Chinese",
  description: "Learn to count in Mandarin from zero into the thousands, then practise hearing prices, telling time, and counting everyday things.",
};

export default async function ChineseNumbersPage() {
  const courseId = "chinese-numbers";
  const chapterIds = chapters.map(({ id }) => id);
  const progress = await readMiniCourseProgress(courseId);

  return (
    <main className="lib-stage">
      <div className="mx-auto max-w-3xl">
        <CoursePinyin backLink={<Link href="/learn/mini-courses" className="lib-back-link">← Mini-courses</Link>}>
          <MiniCourseProgress key={progress?.userId ?? "unavailable"} courseId={courseId} userId={progress?.userId ?? null} initialMastered={progress?.chapters ?? []}>
            <header className="lib-header mt-6">
              <h1>Chinese Numbers</h1>
              <p>Count from zero into the thousands, then use Mandarin numbers for prices, dates, and more. Hear the examples and try two questions in each chapter.</p>
              <MiniCourseStampCount chapterIds={chapterIds} />
            </header>

            <NumbersLaoshi chapterIds={chapterIds} />

            <div className="mb-8">
              <nav aria-label="Mini-course chapters" className="learn-panel">
                <h2 className="font-serif text-2xl text-ink">Chapters</h2>
                <ol className="mt-3 list-decimal space-y-1 pl-6">
                  {chapters.map((chapter) => (
                    <li key={chapter.id}>
                      <a href={`#${chapter.id}`} className="inline-block py-2 font-medium text-ink underline underline-offset-4">
                        {chapter.title}
                      </a>
                      <MiniCourseMasteredMark chapterId={chapter.id} />
                    </li>
                  ))}
                </ol>
              </nav>
            </div>

            <div className="space-y-8">
              {chapters.map((chapter, index) => (
                <section key={chapter.id} id={chapter.id} aria-labelledby={`${chapter.id}-heading`} className="scroll-mt-28 learn-panel">
                  <h2 id={`${chapter.id}-heading`} className="font-serif text-3xl text-ink">{index + 1}. {chapter.title}</h2>
                  <ol className="mt-4 list-decimal space-y-3 pl-6 leading-relaxed">
                    {chapter.guide.map((paragraph) => <li key={paragraph}><RubyText text={paragraph} /></li>)}
                  </ol>

                  <ChapterExamples chapterId={chapter.id} examples={chapter.examples} />

                  <ChapterPractice chapter={chapter} />
                  {chapters[index + 1] && (
                    <a href={`#${chapters[index + 1].id}`} className="learn-secondary-btn mt-3">
                      Next · {chapters[index + 1].title} →
                    </a>
                  )}
                </section>
              ))}
            </div>
            <Link href="/learn/mini-courses" className="lib-back-link mt-6">← Back to mini-courses</Link>
          </MiniCourseProgress>
        </CoursePinyin>
      </div>
    </main>
  );
}
