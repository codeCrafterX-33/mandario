"use client";

import { chineseNumbersAudioUrl } from "@/lib/chinese-numbers-audio";

import { useId, useState } from "react";
import { AudioPromptPlayer } from "@/components/exam/AudioPromptPlayer";
import { RubyText } from "@/components/learn/steps/shared";

type Question = {
  prompt: string;
  options: string[];
  answer: string;
  feedback: string;
  clip?: string;
};

export function NumberPractice({ question, chapterId, onCorrect }: {
  question: Question;
  chapterId: string;
  onCorrect: (answer: string) => void;
}) {
  const name = useId();
  const [selected, setSelected] = useState("");
  const [result, setResult] = useState<"correct" | "retry" | null>(null);

  return (
    <form className="py-4" onSubmit={(event) => {
      event.preventDefault();
      if (!selected) return;
      const correct = selected === question.answer;
      setResult(correct ? "correct" : "retry");
      if (correct) onCorrect(selected);
    }}>
      <fieldset>
        <legend className="font-semibold text-ink"><RubyText text={question.prompt} /></legend>
        {question.clip && (
          <>
            <AudioPromptPlayer
              audioUrl={chineseNumbersAudioUrl(`${chapterId}-practice.mp3`)}
              speechText={question.clip}
              label="Hear the question"
              playbackGroup="chinese-numbers"
              preload="none"
            />
            <details className="my-3 text-sm">
              <summary className="cursor-pointer underline underline-offset-4">Read the audio prompt</summary>
              <p lang="zh-Hans" className="mt-2"><RubyText text={question.clip} /></p>
            </details>
          </>
        )}
        <div className="my-3 flex flex-wrap gap-2">
          {question.options.map((option) => (
            <label key={option} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-ink/25 px-4 has-[:checked]:border-ink has-[:checked]:bg-ink/5">
              <input
                type="radio"
                name={name}
                value={option}
                checked={selected === option}
                onChange={() => {
                  setSelected(option);
                  setResult(null);
                }}
              />
              <span lang={/\p{Script=Han}/u.test(option) ? "zh-Hans" : undefined}><RubyText text={option} /></span>
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" disabled={!selected} className="learn-secondary-btn disabled:opacity-50">Check answer</button>
      <p role="status" className="mt-2 min-h-6 text-sm">
        {result === "correct" ? <>Correct. <RubyText text={question.feedback} /></> : result === "retry" ? "Try again. Choose another answer, then check it." : null}
      </p>
    </form>
  );
}
