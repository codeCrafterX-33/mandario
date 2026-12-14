import { isDatabaseConfigured } from "./env-flags";
import { getUnitCheckpointForLesson } from "./unit-checkpoints";
import { prismadb } from "./prismadb";

// A release can ship the new lesson code before the corresponding quiz rows.
// Gate new Elementary and HSK 4–6 unit ends; earlier HSK levels and offline previews are static.
export async function publishedUnitCheckpoint(trackId: string | undefined, lessonNumber: number) {
  const checkpoint = getUnitCheckpointForLesson(trackId, lessonNumber);
  if (!checkpoint) return null;
  if ((checkpoint.hskLevel === null || checkpoint.hskLevel >= 4) && isDatabaseConfigured()) {
    // An unreadable optional quiz should not block the bundled lesson itself.
    const row = await prismadb.exam.findUnique({
      where: {
        slug: checkpoint.slug, hskLevel: checkpoint.hskLevel, examType: checkpoint.examType,
        ...(checkpoint.hskLevel === null ? { category: { slug: checkpoint.categorySlug } } : {}),
      },
      select: { questionCount: true, _count: { select: { questions: true } } },
    }).catch(() => null);
    if (!row || row.questionCount !== checkpoint.questions.length || row._count.questions !== row.questionCount) {
      return null;
    }
  }
  return { slug: checkpoint.slug, unitNumber: checkpoint.unitNumber };
}
