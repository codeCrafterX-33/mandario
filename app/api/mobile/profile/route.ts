import { readLearningProgress } from "@/lib/read-learning-progress";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { summarizeHskLearningPath, summarizeLearnerProgress } from "@/lib/learner-dashboard";
import {
  mobileErrorResponse,
  mobileJson,
  requireMobileUserId,
} from "@/lib/mobile-api";
import { prismadb } from "@/lib/prismadb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const userId = await requireMobileUserId();
    const fullAccess = await canAccessLearningLibrary(userId);

    const [user, attempts, exams, summary, learningGoal, notesCount] =
      await Promise.all([
        prismadb.user.findUnique({
          where: { id: userId },
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            imageUrl: true,
          },
        }),
        prismadb.examAttempt.findMany({
          where: { userId },
          orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
          select: {
            id: true,
            examId: true,
            status: true,
            score: true,
            expiresAt: true,
            submittedAt: true,
            updatedAt: true,
            exam: {
              select: {
                title: true,
                slug: true,
                hskLevel: true,
                examType: true,
              },
            },
          },
        }),
        prismadb.exam.findMany({
          select: {
            id: true,
            title: true,
            slug: true,
            hskLevel: true,
            examType: true,
          },
          orderBy: [{ hskLevel: "asc" }, { title: "asc" }, { id: "asc" }],
        }),
        fullAccess ? readLearningProgress(userId) : Promise.resolve(null),
        prismadb.learningGoal.findUnique({
          where: { userId },
          select: { trackId: true, targetDate: true },
        }),
        prismadb.personalStudyNote.count({ where: { userId } }),
      ]);

    const now = new Date();
    const accessibleIds = new Set(exams.map((e) => e.id));
    const progress = summarizeLearnerProgress(
      attempts
        .filter((a) => a.exam.examType === "HSK_MOCK")
        .map((a) => ({ ...a, score: Number(a.score) })),
      now,
    );

    const attemptedIds = new Set(attempts.map((a) => a.examId));
    const resumeAttempt = attempts.find(
      (a) =>
        accessibleIds.has(a.examId) &&
        a.status === "IN_PROGRESS" &&
        a.expiresAt > now,
    );
    const nextExam = exams
      .filter((e) => e.examType === "HSK_MOCK")
      .find((e) => !attemptedIds.has(e.id));

    return mobileJson({
      user,
      fullAccess,
      summary,
      metrics: {
        completedExams: progress.completed,
        averageScore: progress.averageScore,
        bestScore: progress.bestScore,
        activeAttempts: progress.active,
        masteredWords:summary?.mastered??0,
        notesCount,
      },
      learningGoal: learningGoal
        ? {
            trackId: learningGoal.trackId,
            targetDate: learningGoal.targetDate
              ? learningGoal.targetDate.toISOString().slice(0, 10)
              : null,
          }
        : null,
      resumeAttempt: resumeAttempt
        ? {
            id: resumeAttempt.id,
            examSlug: resumeAttempt.exam.slug,
            examTitle: resumeAttempt.exam.title,
            expiresAt: resumeAttempt.expiresAt.toISOString(),
          }
        : null,
      nextExam: nextExam ?? null,
      learningPath: summarizeHskLearningPath(exams, attempts),
      recentAttempts: attempts.slice(0, 10).map((a) => ({
        id: a.id,
        status: a.status,
        expiresAt: a.expiresAt.toISOString(),
        score: Number(a.score),
        submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
        updatedAt: a.updatedAt.toISOString(),
        exam: a.exam,
      })),
    });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load profile.");
  }
}
