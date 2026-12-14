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

// Stream one public projection. The illustrated course links and workbook
// navigation do not depend on this query, and the preview is already ready.
async function publishedCatalog() {
  const quizzes = await prismadb.exam.findMany({
    where: {
      examType: {
        in: [ExamType.LISTENING_QUIZ, ExamType.READING_QUIZ, ExamType.VOCABULARY_QUIZ],
      },
    },
    orderBy: [{ hskLevel: "asc" }, { title: "asc" }],
    include: { category: { select: { name: true } } },
  });
  return quizCatalog(quizzes);
}

export default async function QuizzesPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string; track?: string }>;
}) {
  const { level, track } = await searchParams;
  return (
    <QuizzesDesk
      catalog={isDatabaseConfigured() ? publishedCatalog() : quizCatalog(previewQuizzes)}
      initialLevel={level ? Number(level) : undefined}
      initialTrack={track}
      elementaryUnits={elementaryUnits}
    />
  );
}
