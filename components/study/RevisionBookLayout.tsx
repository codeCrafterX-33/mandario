import type { ReactNode } from "react";
import type { ChineseLesson } from "@/lib/chinese-course-types";

// Keep the same DOM layout and responsive styling. Only route dispatch differs.
export function RevisionBookLayout({ lesson, backLabel, link, children, imageOrigin = "" }: {
  lesson: Pick<ChineseLesson, "number" | "title" | "chinese" | "pinyin">;
  backLabel: string;
  link: (action: "back" | "practice" | "notes", className: string, text: string) => ReactNode;
  children: ReactNode;
  imageOrigin?: string | null;
}) {
  return <main className="min-h-screen bg-paper px-5 pb-12 pt-3 text-ink sm:px-8 sm:pt-5" style={{ backgroundImage: imageOrigin === null ? undefined : `linear-gradient(#faf7f2cc, #faf7f2ee), url('${imageOrigin}/images/mandario/word-bank-painting.webp')`, backgroundSize: "cover" }}><div className="mx-auto max-w-6xl">
    <header>
      {link("back", "inline-flex min-h-11 items-center text-sm font-semibold text-emerald-950 underline underline-offset-4", `← ${backLabel}`)}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h1 className="text-2xl font-bold leading-tight sm:text-3xl">{lesson.title}</h1>
          <p className="mt-1 text-sm leading-relaxed text-zinc-600">
            Lesson {lesson.number} <span aria-hidden="true">·</span>{" "}
            <span lang="zh-Hans" className="font-semibold text-emerald-950">{lesson.chinese}</span>{" "}
            <span aria-hidden="true">·</span> {lesson.pinyin}
          </p>
        </div>
        <nav aria-label="Lesson study tools" className="flex flex-wrap gap-2 text-sm font-semibold text-emerald-950">
          {link("practice", "inline-flex min-h-11 items-center rounded-lg border border-[#cdbfa9] bg-[#fffaf0] px-3 hover:bg-white", "Practise")}
          {link("notes", "inline-flex min-h-11 items-center rounded-lg border border-[#cdbfa9] bg-[#fffaf0] px-3 hover:bg-white", "Write a study note")}
        </nav>
      </div>
    </header>
    {children}
  </div></main>;
}
