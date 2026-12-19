import Link from "next/link";
import { dailyIdiom } from "@/lib/daily-idiom";

export function DailyIdiom() {
  const idiom = dailyIdiom(new Date());
  return (
    <section aria-labelledby="daily-idiom-heading" className="learn-panel mt-8 flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0 space-y-1">
        <h2 id="daily-idiom-heading" className="font-serif text-2xl">Idiom of the day</h2>
        <p lang="zh-Hans" className="text-3xl font-semibold">{idiom.hanzi}</p>
        <p className="text-ink/75">{idiom.pinyin}</p>
        <dl className="space-y-1 pt-2 text-sm">
          <div><dt className="inline font-semibold">Literally </dt><dd className="inline">{idiom.literal}</dd></div>
          <div><dt className="inline font-semibold">In use </dt><dd className="inline">{idiom.meaning}</dd></div>
        </dl>
      </div>
      <Link className="learn-action" href={`/learn/mini-courses/chinese-idioms#${idiom.chapterId}`}>Read the story →</Link>
    </section>
  );
}
