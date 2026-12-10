"use client";

import { useRef } from "react";
import type { LessonWritingTask } from "@/lib/chinese-course-types";
import { useExamTimer } from "@/components/exam/useExamTimer";

export type WritingSession =
  | { phase: "read" | "write"; deadlineMs?: number }
  | { phase: "review" };

function WritingCountdown({ deadlineMs, phase, onExpire }: {
  deadlineMs: number;
  phase: "read" | "write";
  onExpire: () => void;
}) {
  const { remainingSeconds } = useExamTimer({
    deadlineMs,
    onTick: (_remainingMs, seconds) => { if (seconds === 0) onExpire(); },
  });
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = String(remainingSeconds % 60).padStart(2, "0");
  return <p role="timer">{phase === "read" ? "Reading" : "Writing"} time left · {minutes}:{seconds}</p>;
}

export function WritingPractice({ task, draft, onDraftChange, session, onSessionChange }: {
  task: LessonWritingTask;
  draft: string;
  onDraftChange: (draft: string) => void;
  session: WritingSession | null;
  onSessionChange: (session: WritingSession) => void;
}) {
  const limits = task.source ? task.timeLimits : undefined;
  const phase = session?.phase ?? (limits ? "ready" : task.source && !draft ? "read" : "write");
  const editor = useRef<HTMLTextAreaElement>(null);
  const review = useRef<HTMLHeadingElement>(null);
  const passage = useRef<HTMLHeadingElement>(null);
  const length = (draft.match(/\p{Script=Han}/gu) ?? []).length;
  const deadlineMs = session && session.phase !== "review" ? session.deadlineMs : undefined;

  function startReading() {
    if (!limits) return;
    onSessionChange({ phase: "read", deadlineMs: Date.now() + limits.readingSeconds * 1000 });
    requestAnimationFrame(() => passage.current?.focus());
  }

  function beginWriting(phaseEndMs?: number) {
    const writingDeadline = limits && phaseEndMs !== undefined
      ? phaseEndMs + limits.writingSeconds * 1000
      : undefined;
    if (writingDeadline !== undefined && writingDeadline <= Date.now()) {
      compareDraft();
      return;
    }
    onSessionChange({ phase: "write", deadlineMs: writingDeadline });
    requestAnimationFrame(() => editor.current?.focus());
  }

  function compareDraft() {
    onSessionChange({ phase: "review" });
    requestAnimationFrame(() => review.current?.focus());
  }

  return (
    <div className="learn-writing-practice">
      <p>{task.prompt}</p>
      <p>{task.expectation}</p>
      {deadlineMs !== undefined && (phase === "read" || phase === "write") && (
        <WritingCountdown
          key={phase}
          deadlineMs={deadlineMs}
          phase={phase}
          onExpire={() => phase === "read" ? beginWriting(deadlineMs) : compareDraft()}
        />
      )}
      {task.source && (phase === "read" || phase === "review") && (
        <section className="learn-writing-reference">
          <h3 ref={passage} tabIndex={-1}>Source passage</h3>
          <p lang="zh-Hans">{task.source}</p>
        </section>
      )}
      {phase === "ready" && limits && (
        <>
          <p>Read for up to {limits.readingSeconds / 60} minutes, then write for up to {limits.writingSeconds / 60} minutes from memory.</p>
          <button type="button" className="learn-action" onClick={startReading}>Start timed reading</button>
        </>
      )}
      {phase === "read" && (
        <button type="button" className="learn-action" onClick={() => beginWriting(
          deadlineMs !== undefined ? Math.min(Date.now(), deadlineMs) : undefined,
        )}>
          Hide passage and start writing
        </button>
      )}
      {(phase === "write" || phase === "review") && (
        <div className="learn-writing-draft">
          <label htmlFor="learn-writing-draft">Your response in Chinese</label>
          <textarea
            ref={editor}
            id="learn-writing-draft"
            lang="zh-Hans"
            rows={7}
            maxLength={5000}
            value={draft}
            readOnly={phase === "review"}
            aria-describedby="learn-writing-count"
            onChange={event => onDraftChange(event.target.value)}
          />
          <p id="learn-writing-count">{length} Chinese {length === 1 ? "character" : "characters"}</p>
          {phase !== "review" && (
            <button type="button" className="learn-action" disabled={!draft.trim()} onClick={compareDraft}>
              Compare with a model response
            </button>
          )}
        </div>
      )}
      {phase === "review" && (
        <div className="learn-writing-reference">
          <h3 ref={review} tabIndex={-1}>Model response</h3>
          <p lang="zh-Hans">{task.model}</p>
          <h4>Review your response</h4>
          <ul>{task.checklist.map(item => <li key={item}>{item}</li>)}</ul>
          <button type="button" className="learn-action" onClick={() => beginWriting()}>Revise my response</button>
        </div>
      )}
    </div>
  );
}
