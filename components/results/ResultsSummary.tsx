import { GlowingExamCard } from "@/components/exam/GlowingExamCard";
import { LaoshiMascot } from "@/components/mascot/LaoshiMascot";
import type { SectionBreakdown } from "@/lib/exam-scoring";

type ResultsSummaryProps = {
  percentage: number;
  isPassed: boolean;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  sections: SectionBreakdown[];
  objectiveCount?: number;
  reviewCount?: number;
  listeningReadingPractice?: boolean;
  practicePoints?: number | null;
};

export function ResultsSummary({
  correctCount,
  incorrectCount,
  isPassed,
  percentage,
  sections,
  totalQuestions,
  unansweredCount,
  objectiveCount,
  reviewCount = 0,
  listeningReadingPractice = false,
  practicePoints = null,
}: ResultsSummaryProps) {
  return (
    <GlowingExamCard variant="paper">
    <section className="rounded-3xl p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <LaoshiMascot
            mood={isPassed ? "clap" : "strict"}
            size="sm"
            className="!m-0"
          />
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-zinc-500">
              {reviewCount ? "Objective Score" : listeningReadingPractice ? "Listening + Reading Practice Score" : "Overall Score"}
            </p>
            <div className="mt-2 flex items-baseline gap-3">
              <span translate="no" className="notranslate tabular-nums text-5xl font-black text-ink">{listeningReadingPractice && practicePoints !== null ? `${practicePoints.toFixed(0)} / 200` : `${percentage.toFixed(0)}%`}</span>
              {reviewCount ? <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">Writing for self-review</span> : <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  isPassed
                    ? "bg-jade-100 text-jade-700"
                    : "bg-vermilion-100 text-vermilion-700"
                }`}
              >
                {listeningReadingPractice ? (isPassed ? "Practice pass (≥ 120/200)" : "Below practice pass (120/200)") : isPassed ? "Passed (≥ 60%)" : "Needs Review (< 60%)"}
              </span>}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-6 text-sm font-semibold">
          <div>
            <p className="text-xs text-zinc-500">Total</p>
            <p translate="no" className="notranslate tabular-nums text-lg font-black text-ink">{totalQuestions}</p>
          </div>
          {reviewCount ? <div><p className="text-xs text-zinc-500">Scored questions</p><p translate="no" className="notranslate tabular-nums text-lg font-black text-ink">{objectiveCount}</p></div> : null}
          {reviewCount ? <div><p className="text-xs text-amber-700">Writing review</p><p translate="no" className="notranslate tabular-nums text-lg font-black text-amber-800">{reviewCount}</p></div> : null}
          <div>
            <p className="text-xs text-jade-600">Correct</p>
            <p translate="no" className="notranslate tabular-nums text-lg font-black text-jade-700">{correctCount}</p>
          </div>
          <div>
            <p className="text-xs text-vermilion-600">Incorrect</p>
            <p translate="no" className="notranslate tabular-nums text-lg font-black text-vermilion-700">{incorrectCount}</p>
          </div>
          <div>
            <p className="text-xs text-zinc-500">Unanswered</p>
            <p translate="no" className="notranslate tabular-nums text-lg font-black text-zinc-700">{unansweredCount}</p>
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
                <p translate="no" className="notranslate tabular-nums mt-1 text-2xl font-black text-ink">{section.reviewCount === section.total ? "Self-review" : listeningReadingPractice ? `${section.percentage} / 100` : `${section.percentage}%`}</p>
                <p translate="no" className="notranslate tabular-nums mt-1 text-xs text-zinc-600">{section.reviewCount === section.total ? `${section.total} written responses` : `${section.correct} / ${section.total - (section.reviewCount ?? 0)} correct`}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
    </GlowingExamCard>
  );
}
