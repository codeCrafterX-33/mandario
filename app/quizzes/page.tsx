import { ExamType } from "@/generated/prisma/enums";
import { isDatabaseConfigured } from "@/lib/env-flags";
import { findHskUnitCheckpointBySlug } from "@/lib/hsk-unit-checkpoints";
import { previewQuizzes } from "@/lib/preview-data";
import { prismadb } from "@/lib/prismadb";
import {
  QuizzesDesk,
  type CheckpointCardData,
  type SkillDrillCardData,
} from "@/components/quizzes/QuizzesDesk";

export const dynamic = "force-dynamic";

export default async function QuizzesPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string }>;
}) {
  const { level: requestedLevel } = await searchParams;
  const parsedLevel = requestedLevel ? Number.parseInt(requestedLevel, 10) : Number.NaN;
  const initialLevel =
    Number.isInteger(parsedLevel) && parsedLevel >= 1 && parsedLevel <= 6
      ? parsedLevel
      : undefined;
  const quizzes = isDatabaseConfigured()
    ? await prismadb.exam.findMany({
        where: {
          examType: {
            in: [ExamType.LISTENING_QUIZ, ExamType.READING_QUIZ, ExamType.VOCABULARY_QUIZ],
          },
        },
        orderBy: [{ hskLevel: "asc" }, { title: "asc" }],
        include: { category: { select: { name: true } } },
      })
    : previewQuizzes;

  const checkpoints: CheckpointCardData[] = [];
  const skillDrills: SkillDrillCardData[] = [];

  for (const quiz of quizzes) {
    const cp = findHskUnitCheckpointBySlug(quiz.slug);
    if (cp) {
      checkpoints.push({
        id: quiz.id,
        slug: quiz.slug,
        title: quiz.title,
        description: cp.description,
        hskLevel: cp.hskLevel,
        unitNumber: cp.unitNumber,
        lessonRange: cp.lessonRange,
        duration: quiz.duration,
        questionCount: quiz.questionCount,
        subjects: cp.subjects,
      });
    } else {
      skillDrills.push({
        id: quiz.id,
        slug: quiz.slug,
        title: quiz.title,
        examType: quiz.examType,
        categoryName: quiz.category.name,
        duration: quiz.duration,
        questionCount: quiz.questionCount,
        isFree: Number(quiz.price) === 0,
      });
    }
  }

  return (
    <QuizzesDesk
      checkpoints={checkpoints}
      skillDrills={skillDrills}
      initialLevel={initialLevel}
    />
  );
}
