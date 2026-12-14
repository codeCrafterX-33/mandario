import type { ExamType } from "@/generated/prisma/enums";
import { findHskUnitCheckpointBySlug } from "./hsk-unit-checkpoints";

type ListedQuiz = {
  id: string;
  slug: string;
  title: string;
  duration: number;
  questionCount: number;
  examType: ExamType;
  category: { name: string };
  price: unknown;
};

// Shared public projection: never pass authored questions or their answer metadata
// to either the web client component or the mobile catalog response.
export function quizCatalog(quizzes: readonly ListedQuiz[]) {
  const checkpoints = [];
  const skillDrills = [];
  for (const quiz of quizzes) {
    const { id, slug, title, duration, questionCount } = quiz;
    const checkpoint = findHskUnitCheckpointBySlug(slug);
    if (checkpoint) {
      const { description, hskLevel, unitNumber, lessonRange, subjects } = checkpoint;
      checkpoints.push({ id, slug, title, duration, questionCount, description, hskLevel, unitNumber, lessonRange, subjects });
    } else {
      skillDrills.push({
        id, slug, title, duration, questionCount, examType: quiz.examType,
        categoryName: quiz.category.name, isFree: Number(quiz.price) === 0,
      });
    }
  }
  // Database title order puts Unit 10 between 1 and 2. Preserve drill ordering.
  checkpoints.sort((a, b) => a.hskLevel - b.hskLevel || a.unitNumber - b.unitNumber);
  return { checkpoints, skillDrills };
}
