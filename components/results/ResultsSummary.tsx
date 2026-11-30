import type { SectionBreakdown } from "@/lib/exam-scoring";

type ResultsSummaryProps = {
  percentage: number;
  isPassed: boolean;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  sections: SectionBreakdown[];
};

export function ResultsSummary({
  correctCount,
  incorrectCount,
  isPassed,
  percentage,
  sections,
  totalQuestions,
  unansweredCount,
}: ResultsSummaryProps) {
  return (
    <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-zinc-500">
            Overall Score
          </p>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="text-5xl font-black text-ink">{percentage.toFixed(0)}%</span>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                isPassed
                  ? "bg-jade-100 text-jade-700"
                  : "bg-vermilion-100 text-vermilion-700"
              }`}
            >
              {isPassed ? "Passed (≥ 60%)" : "Needs Review (< 60%)"}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-6 text-sm font-semibold">
          <div>
            <p className="text-xs text-zinc-500">Total</p>
            <p className="text-lg font-black text-ink">{totalQuestions}</p>
          </div>
          <div>
            <p className="text-xs text-jade-600">Correct</p>
            <p className="text-lg font-black text-jade-700">{correctCount}</p>
          </div>
          <div>
            <p className="text-xs text-vermilion-600">Incorrect</p>
            <p className="text-lg font-black text-vermilion-700">{incorrectCount}</p>
          </div>
          <div>
            <p className="text-xs text-zinc-500">Unanswered</p>
            <p className="text-lg font-black text-zinc-700">{unansweredCount}</p>
          </div>
        </div>
      </div>

      {sections.length > 0 ? (
        <div className="mt-8 border-t border-zinc-100 pt-6">
          <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-500">
            Section Breakdown
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {sections.map((section) => (
              <div
                className="rounded-2xl border border-zinc-200 bg-paper/50 p-4"
                key={section.section}
              >
                <p className="text-xs font-bold text-vermilion-700">{section.section}</p>
                <p className="mt-1 text-2xl font-black text-ink">{section.percentage}%</p>
                <p className="mt-1 text-xs text-zinc-600">
                  {section.correct} / {section.total} correct
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
