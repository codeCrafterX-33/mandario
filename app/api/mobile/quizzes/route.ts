import { ExamType } from "@/generated/prisma/enums";
import { isDatabaseConfigured } from "@/lib/env-flags";
import { quizCatalog } from "@/lib/quiz-catalog";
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

    return mobileJson({ ...quizCatalog(quizzes), previewMode: !dbEnabled });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load quizzes.");
  }
}
