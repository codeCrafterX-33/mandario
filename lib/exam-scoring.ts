import { QuestionSection } from "@/generated/prisma/enums";
import type { QuestionPresentation } from "@/lib/hsk-paper";
import type { ExamQuestion } from "@/lib/exam-questions";
import type { AttemptAnswer } from "@/lib/exam-attempt";

export type ScoredQuestion = {
  id: number;
  databaseId: string;
  section: QuestionSection;
  question: string;
  pinyin: string | null;
  englishTranslation: string | null;
  audioUrl: string | null;
  options: string[];
  presentation?: QuestionPresentation | null;
  selectedAnswer: AttemptAnswer | null;
  correctAnswer: number;
  explanation: string;
  status: "correct" | "incorrect" | "unanswered" | "review";
};

export type SectionBreakdown = {
  section: QuestionSection;
  total: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  percentage: number;
  reviewCount?: number;
};

export type ExamScore = {
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  percentage: number;
  passed: boolean;
  objectiveCount: number;
  reviewCount: number;
  reviewAnsweredCount: number;
  sections: SectionBreakdown[];
  questions: ScoredQuestion[];
};

const PASSING_PERCENTAGE = 60;

export function listeningReadingPracticePoints(
  examSlug: string,
  score: Pick<ExamScore, "reviewCount" | "sections">,
): number | null {
  if (!/^hsk-[3-6]-/.test(examSlug)
    || score.reviewCount !== 0
    || score.sections.length !== 2
    || !score.sections.some(section => section.section === "LISTENING")
    || !score.sections.some(section => section.section === "READING")) return null;
  return score.sections.reduce((sum, section) => sum + section.percentage, 0);
}

export function scoreExamAttempt(
  examQuestions: ExamQuestion[],
  selectedAnswers: Record<number, AttemptAnswer>,
): ExamScore {
  const questions = examQuestions.map((question) => {
    const selectedAnswer = selectedAnswers[question.id] ?? null;
    const responseMode = question.presentation?.responseMode;
    let status: ScoredQuestion["status"];
    if (selectedAnswer === null) status = "unanswered";
    else if (responseMode === "TEXT_REVIEW") status = "review";
    else if (responseMode === "TEXT_EXACT") {
      const expected = question.options[question.correctAnswer]?.trim().toUpperCase().replace(/\s+/g, "");
      status = typeof selectedAnswer === "string" && selectedAnswer.trim().toUpperCase().replace(/\s+/g, "") === expected ? "correct" : "incorrect";
    } else status = selectedAnswer === question.correctAnswer ? "correct" : "incorrect";

    return {
      ...question,
      selectedAnswer,
      status,
    };
  });

  const correctCount = questions.filter((q) => q.status === "correct").length;
  const incorrectCount = questions.filter((q) => q.status === "incorrect").length;
  const unansweredCount = questions.filter((q) => q.status === "unanswered").length;
  const reviewCount = questions.filter(q => q.presentation?.responseMode === "TEXT_REVIEW").length;
  const reviewAnsweredCount = questions.filter(q => q.status === "review").length;
  const objectiveCount = examQuestions.length - reviewCount;
  const percentage =
    objectiveCount === 0
      ? 0
      : Number(((correctCount / objectiveCount) * 100).toFixed(2));

  const sectionOrder: QuestionSection[] = [
    QuestionSection.LISTENING,
    QuestionSection.READING,
    QuestionSection.VOCABULARY,
    QuestionSection.GRAMMAR,
    QuestionSection.WRITING,
  ];

  const sections: SectionBreakdown[] = sectionOrder
    .map((section) => {
      const items = questions.filter((q) => q.section === section);
      if (items.length === 0) return null;
      const correct = items.filter((q) => q.status === "correct").length;
      const incorrect = items.filter((q) => q.status === "incorrect").length;
      const unanswered = items.filter((q) => q.status === "unanswered").length;
      const review = items.filter(q => q.presentation?.responseMode === "TEXT_REVIEW").length;
      return {
        section,
        total: items.length,
        correct,
        incorrect,
        unanswered,
        percentage: Number(((correct / (items.length - review || 1)) * 100).toFixed(1)),
        ...(review ? { reviewCount: review } : {}),
      };
    })
    .filter((entry): entry is SectionBreakdown => entry !== null);

  return {
    totalQuestions: examQuestions.length,
    correctCount,
    incorrectCount,
    unansweredCount,
    percentage,
    passed: reviewCount === 0 && percentage >= PASSING_PERCENTAGE,
    objectiveCount,
    reviewCount,
    reviewAnsweredCount,
    sections,
    questions,
  };
}
