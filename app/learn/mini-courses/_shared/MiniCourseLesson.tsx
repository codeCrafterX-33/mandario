import { MiniCoursePicture } from "@/components/learn/MiniCoursePicture";
import { guideVocabulary } from "@/lib/mini-course-quiz-english";
import { FinalQuiz } from "./FinalQuiz";
import { ChapterTabs } from "./ChapterTabs";
import Link from "next/link";
import { chapterAudio, type MiniCourse } from "@/lib/mini-course-catalog";
import { ChapterExamples } from "./ChapterExamples";
import { ChapterPractice } from "./ChapterPractice";
import { RubyText } from "@/components/learn/steps/shared";
import { CoursePinyin } from "./CoursePinyin";
import { CourseLaoshi } from "./CourseLaoshi";
import { MiniCourseProgress, MiniCourseStampCount } from "@/components/learn/MiniCourseProgress";
import { readMiniCourseProgress } from "@/lib/read-mini-course-progress";
import "@/components/learn/learn.css";
import "@/components/learn/course-library.css";

export async function MiniCourseLesson({ course }: { course: MiniCourse }) {
  const { id: courseId, chapters } = course;
  const chapterIds = chapters.map(({ id }) => id);
  const progress = await readMiniCourseProgress(courseId);

  return (
    <main className="lib-stage mini-course-lesson">
      <div className="mx-auto max-w-3xl">
        <CoursePinyin backLink={<Link href="/learn/mini-courses" className="lib-back-link">← Mini-courses</Link>}>
          <MiniCourseProgress key={progress?.userId ?? "unavailable"} courseId={courseId} userId={progress?.userId ?? null} initialMastered={progress?.chapters ?? []}>
            <header className="learn-lesson-header">
              <div>
                <h1>{course.title}</h1>
                <p>{course.intro}</p>
              </div>
              <MiniCourseStampCount chapterIds={chapterIds} />
            </header>

            <CourseLaoshi title={course.title} tip={course.tip} review={course.review} chapterIds={chapterIds} />

            <ChapterTabs chapters={[...chapters.map((chapter, index) => {
              const audio = chapterAudio(course, chapter);
              const vocabulary = guideVocabulary(chapter.guide, chapter.examples);
              return {
                id: chapter.id,
                title: chapter.title,
                panel: (
                  <section key={chapter.id} id={chapter.id} aria-labelledby={`${chapter.id}-heading`} className="scroll-mt-28 learn-panel">
                    <h2 id={`${chapter.id}-heading`} tabIndex={-1} className="font-serif text-3xl text-ink">{index + 1}. {chapter.title}</h2>
                    {"picture" in chapter && <MiniCoursePicture pictureKey={chapter.picture} />}
                    <ol className="mt-4 list-decimal space-y-3 pl-6 leading-relaxed">
                      {chapter.guide.map((paragraph) => <li key={paragraph}><RubyText text={paragraph} /></li>)}
                    </ol>

                    {vocabulary.length > 0 && <details className="mt-4 text-sm">
                      <summary className="cursor-pointer font-semibold min-h-11 flex items-center">Key words and meanings ({vocabulary.length})</summary>
                      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 mt-2">
                        {vocabulary.map(({ word, meaning }) => <div key={word} className="border-b border-ink/15 pb-2">
                          <dt><RubyText text={word} /></dt><dd data-english-gloss className="text-ink/75">{meaning}</dd>
                        </div>)}
                      </dl>
                    </details>}
                    <ChapterExamples audio={audio} tones={courseId === "chinese-tones"} chapterId={chapter.id} examples={chapter.examples} />

                    <ChapterPractice practiceUrl={audio.practice} chapter={chapter} />
                    <a href={`#${chapters[index + 1]?.id ?? "final-quiz"}`} className="learn-secondary-btn mt-3">
                      Next · {chapters[index + 1]?.title ?? "Final Quiz"} →
                    </a>
                  </section>
                ),
              };
            }), { id: "final-quiz", title: "Final Quiz", panel: <FinalQuiz courseId={courseId} chapterIds={chapterIds} /> }]} />
            <Link href="/learn/mini-courses" className="lib-back-link mt-6">← Back to mini-courses</Link>
          </MiniCourseProgress>
        </CoursePinyin>
      </div>
    </main>
  );
}
