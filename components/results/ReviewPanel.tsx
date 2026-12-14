/* eslint-disable @next/next/no-img-element -- Exam review crops use authenticated media URLs and variable intrinsic dimensions; preserve direct requests and natural sizing. */
"use client";


import { AnswerExplanation } from "./AnswerExplanation";
import { WritingReviewButton } from "./WritingReviewButton";
import { QuestionBody } from "@/components/exam/QuestionBody";
import { QuestionMaterialImage } from "@/components/exam/QuestionMaterialImage";
import { QuestionOptionText } from "@/components/exam/QuestionOptionText";
import { useState } from "react";
import { CheckCircle2, XCircle, MinusCircle } from "lucide-react";
import type { ScoredQuestion } from "@/lib/exam-scoring";

import type { AnswerReviewContent } from "@/lib/answer-review-types";

const optionLabels = ["A", "B", "C", "D", "E", "F"];

export function ReviewPanel({
  languages = {}, questions, attemptId, reviewedQuestions,
  initialQuestionId,
  answerReviews = {},
}: {
  languages?: Record<string, ReturnType<typeof import("@/lib/review-language").reviewLanguage>>;
  questions: ScoredQuestion[];
  attemptId: string;
  reviewedQuestions: string[];
  answerReviews?: Record<string, AnswerReviewContent>;
  initialQuestionId?: number;
}) {
  const [filter, setFilter] = useState<"all" | ScoredQuestion["status"]>("all");
  const filtered = questions.filter((q) =>
    filter === "all" ? true : q.status === filter,
  );

  return (
    <section className="mt-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-3xl font-serif text-ink">Answer &amp; Pinyin Review</h2>
        <div className="flex flex-wrap gap-2">
          {(["all", "incorrect", "correct", "unanswered", "review"] as const).filter(mode => mode !== "review" || questions.some(q => q.status === mode)).map((mode) => (
            <button
              className={`min-h-11 rounded-full px-4 py-2 text-sm font-bold capitalize transition ${
                filter === mode
                  ? "bg-ink text-white"
                  : "border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
              }`}
              aria-pressed={filter === mode}
              key={mode}
              onClick={() => setFilter(mode)}
              type="button"
            >
              {mode === "review" ? "Self-review" : mode}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-5">
        {!filtered.length && <p role="status" className="rounded-xl bg-white p-5">No questions match this filter.</p>}
        {filtered.map((q) => {
          const language = languages[q.databaseId];
          const bilingual = answerReviews[q.databaseId];
          const isHighlighted = initialQuestionId === q.id;
          return (
            <article key={q.databaseId} id={`question-${q.id}`} className={`scroll-mt-24 rounded-2xl border border-stone-300 bg-white p-4 sm:p-6 [overflow-wrap:anywhere] ${isHighlighted ? "ring-2 ring-vermilion-400" : ""}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-bold text-zinc-700">
                    Q{q.id}
                  </span>
                  <span className="rounded-full bg-vermilion-50 px-3 py-1 text-xs font-bold text-vermilion-700">
                    {q.section}
                  </span>
                </div>

                {q.status === "correct" ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-jade-700">
                    <CheckCircle2 size={15} /> Correct
                  </span>
                ) : q.status === "incorrect" ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-vermilion-700">
                    <XCircle size={15} /> Incorrect
                  </span>
                ) : q.status === "review" ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700">Self-review</span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-zinc-500">
                    <MinusCircle size={15} /> Unanswered
                  </span>
                )}
              </div>

              <p className="mt-4 text-lg font-bold text-ink">{q.question}</p>
              {language?.prompt || q.pinyin ? (
                <p className="mt-1 text-base leading-relaxed text-vermilion-700" lang="zh-Latn">{language?.prompt || q.pinyin}</p>
              ) : null}
              {language?.english || q.englishTranslation ? (
                <p className="mt-1 text-base text-zinc-600" lang="en">{language?.english || q.englishTranslation}</p>
              ) : null}

              {q.presentation?.body && <QuestionBody presentation={q.presentation} />}
              {q.presentation?.imageUrl && <img src={q.presentation.imageUrl} alt={`Original question ${q.id}`} className="mt-4 max-h-96 max-w-full object-contain" />}
              {q.presentation?.imageUrls?.map(url => <a className="mt-4 block" href={url} key={url} rel="noopener noreferrer" target="_blank"><QuestionMaterialImage src={url} alt={`Original question material for question ${q.id}`} /></a>)}
              {q.presentation?.responseMode ? <div className="mt-4 space-y-3 rounded-2xl bg-paper p-4 text-sm text-ink">
                <p><strong>Your answer:</strong> {typeof q.selectedAnswer === "string" ? q.selectedAnswer : "No answer entered"}</p>
                <p><strong>{q.presentation.responseMode === "TEXT_REVIEW" ? "Source reference answer" : "Expected order"}:</strong> {q.options[q.correctAnswer]}</p>
                {q.presentation.responseMode === "TEXT_REVIEW" ? <p className="text-zinc-600">Compare the meaning, word order, and characters yourself. Valid answers can differ from the reference.</p> : null}
                {q.section === 'WRITING' && q.status === 'review' && <WritingReviewButton attemptId={attemptId} questionId={q.databaseId} reviewed={reviewedQuestions.includes(q.databaseId)} />}
              </div> : <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {q.options.map((opt, idx) => {
                  const isCorrect = idx === q.correctAnswer;
                  const isSelected = idx === q.selectedAnswer;
                  return (
                    <div
                      className={`rounded-xl border px-4 py-2.5 text-sm font-medium ${
                        isCorrect
                          ? "border-jade-500 bg-jade-50 text-jade-900"
                          : isSelected
                            ? "border-vermilion-400 bg-vermilion-50 text-vermilion-900"
                            : "border-zinc-200 bg-zinc-50/50 text-zinc-700"
                      }`}
                      key={idx}
                    >
                      <span className="mr-2 font-black">{optionLabels[idx]}.</span>
                      {q.presentation?.optionImages?.[idx] ? <img src={q.presentation.optionImages[idx]} alt={opt} className="mt-2 h-28 object-contain" /> : <QuestionOptionText text={opt} pinyin={language?.options[idx]?.reading || q.presentation?.optionPinyin?.[idx]} segments={q.presentation?.optionRuby?.[idx]} />}
                      {language?.options[idx]?.english && <p lang="en" className="mt-1 font-normal">{language.options[idx].english}</p>}
                      {(isCorrect || isSelected) && <span className="mt-1 block text-xs font-bold">{isCorrect ? (isSelected ? "Correct · Your answer" : "Correct answer") : "Your answer"}</span>}
                    </div>
                  );
                })}
              </div>}

              {language?.recording && <p lang="en" className="mt-3 text-zinc-700"><strong>Recording in English</strong> · {language.recording}</p>}
              {bilingual && <AnswerExplanation bilingual={bilingual} />}
              <div className="mt-4 rounded-2xl bg-paper p-4 text-sm leading-6 text-zinc-700">
                <span className="font-bold text-ink">Explanation: </span>
                {q.explanation}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
