import { ExamType } from "@/generated/prisma/enums";
import { isDatabaseConfigured } from "@/lib/env-flags";
import { quizCatalog } from "@/lib/quiz-catalog";
import { previewQuizzes } from "@/lib/preview-data";
import { prismadb } from "@/lib/prismadb";
import { QuizzesDesk } from "@/components/quizzes/QuizzesDesk";
import elementary from "@/content/course/elementary-1/manifest.json";

export const dynamic = "force-dynamic";

// A course unit can be reviewed before its quiz is published. Only the public
// unit index crosses the server boundary, never the lessons or question bank.
const elementaryUnits = elementary.units.map(({ number, title, subtitle, lessons }) => ({
  unitNumber: number,
  title,
  description: subtitle,
  lessonRange: `Lessons ${lessons[0].number}–${lessons[lessons.length - 1].number}`,
}));

export default async function QuizzesPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string; track?: string }>;
}) {
  const { level, track } = await searchParams;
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

  return (
    <QuizzesDesk
      {...quizCatalog(quizzes)}
      initialLevel={level ? Number(level) : undefined}
      initialTrack={track}
      elementaryUnits={elementaryUnits}
    />
  );
}
