import type { AnswerReviewContent } from "@/lib/answer-review-types";

export function AnswerExplanation({ bilingual }: { bilingual: AnswerReviewContent }) {
  return (<div className="mt-5 space-y-4 rounded-2xl border border-jade-100 bg-jade-50/40 p-4">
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
  </div>);
}
