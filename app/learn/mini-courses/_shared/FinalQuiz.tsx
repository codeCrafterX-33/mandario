"use client";

import { useEffect, useRef, useState } from "react";
import { AudioPromptPlayer, stopAudioPlaybackGroup } from "@/components/exam/AudioPromptPlayer";
import { LessonStampBurst } from "@/components/learn/LessonStampBurst";
import { useMiniCourseProgress } from "@/components/learn/MiniCourseProgress";
import { RubyText } from "@/components/learn/steps/shared";
import { LaoshiMessage } from "@/components/mascot/LaoshiMessage";
import { quizEnglish } from "@/lib/mini-course-quiz-english";
import { useMiniCourseQuiz } from "@/lib/use-mini-course-quiz";
import { quizHistory } from "@/lib/mini-course-quiz-history";

export function FinalQuiz({ courseId, chapterIds }: { courseId: string; chapterIds: string[] }) {
  const progress = useMiniCourseProgress();
  return <Quiz key={progress.userId} courseId={courseId} chapterIds={chapterIds} />;
}

function Quiz({ courseId, chapterIds }: { courseId: string; chapterIds: string[] }) {
  const { userId, mastered, saveQuiz } = useMiniCourseProgress();
  const [burst, setBurst] = useState(false);
  const [showEnglish, setShowEnglish] = useState(false);
  const quiz = useMiniCourseQuiz(async payload => {
    const response = await fetch("/api/learn/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "mini-course-quiz", courseId, expectedUserId: userId, ...payload }),
    });
    if (!response.ok) throw new Error("Quiz request failed");
    return response.json();
  }, result => {
    if (result.score >= 12 && !mastered.has("final-quiz") && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) setBurst(true);
    saveQuiz(result.completedSteps);
  });
  const unlocked = Boolean(userId) && chapterIds.every(id => mastered.has(id));
  const { attempts, best } = quizHistory([...mastered]);
  const { question, result, attempt, busy } = quiz;
  const resultHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (result && !document.getElementById("final-quiz")?.parentElement?.hidden) {
      resultHeading.current?.focus();
    }
  }, [result]);
  return <section id="final-quiz" className="learn-panel scroll-mt-28 space-y-4">
    <h2 id="final-quiz-heading" tabIndex={-1} className="font-serif text-3xl">Final Quiz</h2>
    {burst && <LessonStampBurst onFinish={() => setBurst(false)} />}
    {!unlocked ? <p>Collect all {chapterIds.length} chapter stamps to unlock the final quiz.</p> : <>
      {attempts > 0 && <p>Best score {best}/15 · {attempts} {attempts === 1 ? "attempt" : "attempts"}</p>}
      {result ? <>
        <h3 ref={resultHeading} tabIndex={-1} className="font-serif text-2xl" role="status">{result.score >= 12 ? "Passed" : "Keep practising"} · {result.score}/15</h3>
        {result.score >= 12 && <LaoshiMessage>Well done! You earned your course mastery stamp.</LaoshiMessage>}
        {result.review.length > 0 && <ul className="space-y-4">
          {result.review.map(item => <li key={item.id}>
            <p className="font-semibold"><RubyText text={attempt?.questions.find(q => q.id === item.id)?.prompt ?? ""} /></p>
            <p>Correct answer · <RubyText text={item.answer} /></p>
            {quizEnglish(item.answer) && <p className="text-sm text-ink/75">{quizEnglish(item.answer)}</p>}
            {item.feedback && <p>{item.feedback}</p>}
            <a className="lib-back-link" href={"#" + item.chapter}>Review {item.title}</a>
          </li>)}
        </ul>}
        <button className="learn-secondary-btn" disabled={busy} onClick={() => void quiz.run(false)}>Try again</button>
      </> : question && attempt ? <>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p role="status">Question {quiz.index + 1} of 15 · {quiz.count} answered</p>
          <button type="button" role="switch" aria-checked={showEnglish} className="learn-pinyin-toggle min-h-11" onClick={() => setShowEnglish(value => !value)}>English: {showEnglish ? "On" : "Off"}</button>
        </div>
        {question.audio && <AudioPromptPlayer key={question.id} recordingOnly playbackGroup="mini-course" preload="none" audioUrl={question.audio} speechText="" label="Hear the question" />}
        <fieldset key={question.id} disabled={busy} className="space-y-2">
          <legend className="font-semibold"><RubyText text={question.prompt} /></legend>
          {question.options.map(option => <label key={option} className="flex min-h-11 items-center gap-2 rounded-lg border border-ink/20 px-3">
            <input type="radio" name="final-quiz-answer" checked={quiz.answers[question.id] === option} onChange={() => quiz.answer(option)} />
            <span className="min-w-0"><RubyText text={option} />{showEnglish && quizEnglish(option) && <span className="block text-sm font-normal text-ink/75">{quizEnglish(option)}</span>}</span>
          </label>)}
        </fieldset>
        <div className="flex flex-wrap gap-2">
          <button className="learn-secondary-btn" disabled={busy || quiz.index === 0} onClick={() => { stopAudioPlaybackGroup("mini-course"); quiz.setIndex(quiz.index - 1); }}>Previous</button>
          <button className="learn-secondary-btn" disabled={busy || quiz.index === 14} onClick={() => { stopAudioPlaybackGroup("mini-course"); quiz.setIndex(quiz.index + 1); }}>Next question</button>
          <button className="learn-secondary-btn" disabled={busy || quiz.count !== 15} onClick={() => { stopAudioPlaybackGroup("mini-course"); void quiz.run(true); }}>{busy ? "Saving…" : "Submit quiz"}</button>
        </div>
      </> : <>
        <p>Answer 15 questions. Score at least 12 to earn your course mastery stamp.</p>
        <button className="learn-secondary-btn" disabled={busy} onClick={() => void quiz.run(false)}>{busy ? "Loading…" : "Start quiz"}</button>
      </>}
      {quiz.error && <p role="alert">{quiz.error}</p>}
    </>}
  </section>;
}
