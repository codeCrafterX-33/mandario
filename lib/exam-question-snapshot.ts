import { parseQuestionPresentation, type PaperConfig } from "@/lib/hsk-paper";
import type { Prisma } from "@/generated/prisma/client";
import { AnswerOption, QuestionSection } from "@/generated/prisma/enums";
import {
  mapStoredQuestions,
  type ExamQuestion,
  type StoredQuestion,
} from "@/lib/exam-questions";

const validAnswerOptions = new Set<string>(Object.values(AnswerOption));
const validQuestionSections = new Set<string>(Object.values(QuestionSection));

function isStoredQuestion(value: unknown): value is StoredQuestion {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  const question = value as Record<string, unknown>;

  return (
    typeof question.id === "string" &&
    typeof question.section === "string" &&
    validQuestionSections.has(question.section) &&
    typeof question.questionText === "string" &&
    (question.pinyin === null || typeof question.pinyin === "string") &&
    (question.englishTranslation === null || typeof question.englishTranslation === "string") &&
    (question.audioUrl === null || typeof question.audioUrl === "string") &&
    typeof question.optionA === "string" &&
    typeof question.optionB === "string" &&
    typeof question.optionC === "string" &&
    typeof question.optionD === "string" &&
    typeof question.optionE === "string" &&
    (question.optionF === undefined || typeof question.optionF === "string") &&
    (question.presentation == null || parseQuestionPresentation(question.presentation) !== null) &&
    typeof question.correctAnswer === "string" &&
    validAnswerOptions.has(question.correctAnswer) &&
    typeof question.explanation === "string"
  );
}

export function createQuestionSnapshot(
  questions: StoredQuestion[],
  paper?: PaperConfig | null,
): Prisma.InputJsonValue {
  const snapshot = questions.map((question) => ({
    id: question.id,
    section: question.section,
    questionText: question.questionText,
    pinyin: question.pinyin,
    englishTranslation: question.englishTranslation,
    audioUrl: question.audioUrl,
    optionA: question.optionA,
    optionB: question.optionB,
    optionC: question.optionC,
    optionD: question.optionD,
    optionE: question.optionE,
    optionF: question.optionF ?? "",
    presentation: (parseQuestionPresentation(question.presentation) ?? null) as Prisma.InputJsonValue,
    correctAnswer: question.correctAnswer,
    explanation: question.explanation,
  }));
  return paper ? { questions: snapshot, paper } : snapshot;
}

export function getSnapshotQuestions(value: unknown): StoredQuestion[] | null {
  if (value && typeof value === "object" && !Array.isArray(value)) value = (value as Record<string, unknown>).questions;
  if (!Array.isArray(value) || !value.every(isStoredQuestion)) {
    return null;
  }

  return value;
}

export function resolveAttemptQuestions(
  snapshot: unknown,
  fallbackQuestions: StoredQuestion[],
): ExamQuestion[] {
  return mapStoredQuestions(getSnapshotQuestions(snapshot) ?? fallbackQuestions);
}
