import { ExamType } from "@/generated/prisma/enums";
import { prismadb } from "@/lib/prismadb";
import { summarizeCourseLearningProgress } from "@/lib/learning-progress-summary";
import { getPublishedCourseCatalog } from "@/lib/published-course-reader";
import { listeningEpisodes } from "@/lib/listening-curriculum";
import type { SpeakingMeta } from "@/lib/listening-measurement";
import { listeningContentVersion } from "@/lib/listening-progress";

export async function readLearningProgress(userId: string) {
  const now = new Date();
  const [
    lessonRows,
    practised,
    mastered,
    due,
    quizzes,
    completedListening,
    latestListening,
    latestPractice,
    mockExams,
    catalog,
  ] = await Promise.all([
    prismadb.courseLessonProgress.findMany({
      where: { userId },
      select: { lessonSlug: true, completedSteps: true },
    }),
    prismadb.vocabularyProgress.count({ where: { userId } }),
    prismadb.vocabularyProgress.count({ where: { userId, masteryLevel: 5 } }),
    prismadb.vocabularyProgress.count({
      where: { userId, nextReviewAt: { lte: now } },
    }),
    prismadb.examAttempt.count({
      where: {
        userId,
        status: { in: ["SUBMITTED", "AUTO_SUBMITTED"] },
        exam: {
          examType: {
            in: [
              ExamType.LISTENING_QUIZ,
              ExamType.READING_QUIZ,
              ExamType.VOCABULARY_QUIZ,
            ],
          },
        },
      },
    }),
    prismadb.listeningAttempt.groupBy({
      by: ["episodeId"],
      where: {
        userId,
        completedAt: { not: null },
        OR: listeningEpisodes.map((episode) => ({
          episodeId: episode.id,
          contentVersion: listeningContentVersion(episode),
        })),
      },
    }),
    prismadb.listeningAttempt.findFirst({
      where: { userId, completedAt: { not: null } },
      orderBy: { updatedAt: "desc" },
      select: {
        correctCount: true,
        questionCount: true,
        measurementVersion: true,
        independentScore: true,
      },
    }),
    prismadb.listeningAttempt.findFirst({
      where: { userId, measurementVersion: 1 },
      orderBy: { updatedAt: "desc" },
      select: { speakingMeta: true },
    }),
    prismadb.examAttempt.count({
      where: {
        userId,
        status: { in: ["SUBMITTED", "AUTO_SUBMITTED"] },
        exam: { examType: ExamType.HSK_MOCK },
      },
    }),
    getPublishedCourseCatalog(),
  ]);
  const progress = summarizeCourseLearningProgress(lessonRows, catalog.trackList);

  const speaking = latestPractice?.speakingMeta as SpeakingMeta | null;
  return {
    progress,
    practised,
    mastered,
    due,
    quizzes,
    mockExams,
    completedEpisodes: completedListening.length,
    totalEpisodes: listeningEpisodes.length,
    latestListening: latestListening && {
      correctCount: latestListening.correctCount,
      questionCount: latestListening.questionCount,
      kind:
        latestListening.measurementVersion !== 1
          ? "Earlier check (unclassified)"
          : latestListening.independentScore !== null
            ? "Independent listening"
            : "Assisted or repeat check",
    },
    speaking: speaking && {
      recorded: speaking.recordedLines.length,
      roles: speaking.completedRoles.length,
    },
  };
}
