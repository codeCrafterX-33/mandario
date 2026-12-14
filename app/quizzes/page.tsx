import { ExamType } from "@/generated/prisma/enums";
import { isDatabaseConfigured } from "@/lib/env-flags";
import { quizCatalog } from "@/lib/quiz-catalog";
import { previewQuizzes } from "@/lib/preview-data";
import { prismadb } from "@/lib/prismadb";
import { QuizzesDesk } from "@/components/quizzes/QuizzesDesk";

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

  return <QuizzesDesk {...quizCatalog(quizzes)} initialLevel={initialLevel} />;
}
