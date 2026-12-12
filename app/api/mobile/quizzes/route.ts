import { ExamType } from "@/generated/prisma/enums";
import { isDatabaseConfigured } from "@/lib/env-flags";
import { findHskUnitCheckpointBySlug } from "@/lib/hsk-unit-checkpoints";
import { mobileErrorResponse, mobileJson } from "@/lib/mobile-api";
import { previewQuizzes } from "@/lib/preview-data";
import { prismadb } from "@/lib/prismadb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const dbEnabled = isDatabaseConfigured();
    const quizzes = dbEnabled
      ? await prismadb.exam.findMany({
          where: {
            examType: {
              in: [
                ExamType.LISTENING_QUIZ,
                ExamType.READING_QUIZ,
                ExamType.VOCABULARY_QUIZ,
              ],
            },
          },
          orderBy: [{ hskLevel: "asc" }, { title: "asc" }],
          include: { category: { select: { name: true } } },
        })
      : previewQuizzes;

    const checkpoints = [];
    const skillDrills = [];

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

    return mobileJson({
      checkpoints,
      skillDrills,
      previewMode: !dbEnabled,
    });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load quizzes.");
  }
}
