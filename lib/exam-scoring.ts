import { QuestionSection } from "@/generated/prisma/enums";
import type { QuestionPresentation } from "@/lib/hsk-paper";
import type { ExamQuestion } from "@/lib/exam-questions";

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
  selectedAnswer: number | null;
  correctAnswer: number;
  explanation: string;
  status: "correct" | "incorrect" | "unanswered";
};

export type SectionBreakdown = {
  section: QuestionSection;
  total: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  percentage: number;
};

export type ExamScore = {
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  percentage: number;
  passed: boolean;
  sections: SectionBreakdown[];
  questions: ScoredQuestion[];
};

const PASSING_PERCENTAGE = 60;

export function scoreExamAttempt(
  examQuestions: ExamQuestion[],
  selectedAnswers: Record<number, number>,
): ExamScore {
  const questions = examQuestions.map((question) => {
    const selectedAnswer = selectedAnswers[question.id] ?? null;
    const status: ScoredQuestion["status"] =
      selectedAnswer === null
        ? "unanswered"
        : selectedAnswer === question.correctAnswer
          ? "correct"
          : "incorrect";

    return {
      ...question,
      selectedAnswer,
      status,
    };
  });

  const correctCount = questions.filter((q) => q.status === "correct").length;
  const incorrectCount = questions.filter((q) => q.status === "incorrect").length;
  const unansweredCount = questions.filter((q) => q.status === "unanswered").length;
  const percentage =
    examQuestions.length === 0
      ? 0
      : Number(((correctCount / examQuestions.length) * 100).toFixed(2));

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
      return {
        section,
        total: items.length,
        correct,
        incorrect,
        unanswered,
        percentage: Number(((correct / items.length) * 100).toFixed(1)),
      };
    })
    .filter((entry): entry is SectionBreakdown => entry !== null);

  return {
    totalQuestions: examQuestions.length,
    correctCount,
    incorrectCount,
    unansweredCount,
    percentage,
    passed: percentage >= PASSING_PERCENTAGE,
    sections,
    questions,
  };
}
