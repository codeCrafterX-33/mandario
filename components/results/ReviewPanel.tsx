/* eslint-disable @next/next/no-img-element -- Exam review crops use authenticated media URLs and variable intrinsic dimensions; preserve direct requests and natural sizing. */
"use client";

import { GlowingExamCard } from "@/components/exam/GlowingExamCard";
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
  questions, attemptId, reviewedQuestions,
  initialQuestionId,
  answerReviews = {},
}: {
  questions: ScoredQuestion[];
  attemptId: string;
  reviewedQuestions: string[];
  answerReviews?: Record<string, AnswerReviewContent>;
  initialQuestionId?: number;
}) {
  const [filter, setFilter] = useState<"all" | "incorrect" | "correct">("all");
  const filtered = questions.filter((q) =>
    filter === "all" ? true : q.status === filter,
  );

  return (
    <section className="mt-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-black text-ink">Answer &amp; Pinyin Review</h2>
        <div className="flex gap-2">
          {(["all", "incorrect", "correct"] as const).map((mode) => (
            <button
              className={`rounded-full px-4 py-1.5 text-xs font-bold capitalize transition ${
                filter === mode
                  ? "bg-ink text-white"
                  : "border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
              }`}
              key={mode}
              onClick={() => setFilter(mode)}
              type="button"
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-5">
        {filtered.map((q) => {
          const bilingual = answerReviews[q.databaseId];
          const isHighlighted = initialQuestionId === q.id;
          return (
            <GlowingExamCard variant="paper" key={q.databaseId} className={isHighlighted ? "ring-2 ring-vermilion-400" : ""}>
            <article id={`question-${q.id}`} className="scroll-mt-24 rounded-3xl p-6">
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
              {q.pinyin ? (
                <p className="mt-1 text-sm font-medium text-vermilion-600">{q.pinyin}</p>
              ) : null}
              {q.englishTranslation ? (
                <p className="mt-1 text-sm text-zinc-500">{q.englishTranslation}</p>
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
                      {q.presentation?.optionImages?.[idx] ? <img src={q.presentation.optionImages[idx]} alt={opt} className="mt-2 h-28 object-contain" /> : <QuestionOptionText text={opt} pinyin={q.presentation?.optionPinyin?.[idx]} segments={q.presentation?.optionRuby?.[idx]} />}
                    </div>
                  );
                })}
              </div>}

              {bilingual ? <div className="mt-5 space-y-4 rounded-2xl border border-jade-100 bg-jade-50/40 p-4">
                <h3 className="font-bold text-ink">Understand the answer</h3>
                <p className="text-sm text-zinc-700">{bilingual.guide}</p>
                {bilingual.units.map((unit, index) => <div className="space-y-2 border-t border-jade-100 pt-3" key={index}>
                  <h4 className="text-xs font-bold uppercase tracking-wide text-jade-800">{({ transcript: "Listening transcript", passage: "Reading passage", choices: "Answer choices", statement: "Question statement", answer: "Correct answer meaning", completed: "Text with the correct answer" } as Record<string, string>)[unit.role] ?? "Source text"}</h4>
                  <p className="whitespace-pre-line leading-relaxed" lang="zh-Hans">{unit.chinese}</p>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-vermilion-700" lang="zh-Latn">{unit.pinyin}</p>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-zinc-700" lang="en"><strong>English (automatic): </strong>{unit.english}</p>
                </div>)}
                <p className="text-xs text-zinc-500">English translations and pinyin are generated automatically; compare them with the original Chinese and paper images.{bilingual.machineTranscript ? " This listening transcript was generated from audio and may contain recognition errors." : ""}</p>
                {bilingual.transcriptPending ? <p className="text-sm text-amber-800">A reliable transcript is still being prepared for this recording.</p> : null}
              </div> : null}
              <div className="mt-4 rounded-2xl bg-paper p-4 text-sm leading-6 text-zinc-700">
                <span className="font-bold text-ink">Explanation: </span>
                {q.explanation}
              </div>
            </article>
            </GlowingExamCard>
          );
        })}
      </div>
    </section>
  );
}
