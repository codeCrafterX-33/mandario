import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div>
          <p className="flex items-center gap-2 text-lg font-black text-ink">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-vermilion-500 text-xs font-bold text-white">
              汉
            </span>
            Mandario
          </p>
          <p className="mt-1 text-sm text-zinc-600">
            Comprehensive Mandarin Chinese & HSK 1–6 exam preparation.
          </p>
        </div>

        <div className="flex flex-wrap gap-6 text-sm font-semibold text-zinc-600">
          <Link className="hover:text-vermilion-600" href="/hsk-exams" prefetch={false}>
            HSK Exams
          </Link>
          <Link className="hover:text-vermilion-600" href="/learn" prefetch={false}>Learn Chinese</Link>
          <Link className="hover:text-vermilion-600" href="/quizzes" prefetch={false}>
            Quizzes
          </Link>
          <Link className="hover:text-vermilion-600" href="/vocabulary" prefetch={false}>
            Vocabulary
          </Link>
          <Link className="hover:text-vermilion-600" href="/profile" prefetch={false}>
            Your dashboard
          </Link>
        </div>
      </div>
    </footer>
  );
}
