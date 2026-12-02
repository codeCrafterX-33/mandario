import { createHash } from "node:crypto";
import type { ExamQuestion } from "@/lib/exam-questions";

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined).sort(([a], [b]) => a.localeCompare(b)).map(([key, v]) => [key, canonical(v)]));
  return value;
}

export function answerReviewSignature(q: ExamQuestion): string {
  return createHash("sha256").update(JSON.stringify(canonical({
    section: q.section, question: q.question, options: q.options,
    correctAnswer: q.correctAnswer, explanation: q.explanation,
    presentation: q.presentation ?? null,
  }))).digest("hex");
}
