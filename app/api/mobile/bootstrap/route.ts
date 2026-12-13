import { hskTrackIds, isCourseTrackId } from "@/lib/chinese-course";
import { getPublishedCourseCatalog } from "@/lib/published-course-reader";
import { findCourseResume } from "@/lib/course-resume";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { isClerkConfigured, isDatabaseConfigured } from "@/lib/env-flags";
import { summarizeLearnerProgress } from "@/lib/learner-dashboard";
import { summarizeCourseLearningProgress } from "@/lib/learning-progress-summary";
import { chooseStudyAction } from "@/lib/study-next-action";
import { loadStudyNextProgress } from "@/lib/study-next-progress";
import {
  getOptionalMobileUserId,
  mobileErrorResponse,
  mobileJson,
} from "@/lib/mobile-api";
import { prismadb } from "@/lib/prismadb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const clerkConfigured = isClerkConfigured();
    const databaseConfigured = isDatabaseConfigured();
    const userId = await getOptionalMobileUserId();

    const track = request && new URL(request.url).searchParams.get("track");
    const tracks = isCourseTrackId(track) ? [track] : track === "hsk" ? [...hskTrackIds] : undefined;
    const catalog = await getPublishedCourseCatalog(tracks?.length === 1 ? tracks[0] : undefined);
    const firstTrack = catalog.tracks[tracks?.[0] ?? "elementary-1"];
    const firstLesson = firstTrack?.lessons[0];
    const defaultNextAction = {
      title: firstLesson?.title ?? "Start Lesson 1",
      detail: firstTrack
        ? `${firstTrack.title} · Lesson ${firstLesson?.number ?? 1}`
        : "Begin your Mandarin foundations",
      href: firstLesson ? `/learn/${firstLesson.slug}` : "/learn",
      action: "Start lesson",
    };

    if (!userId || !databaseConfigured) {
      return mobileJson({
        clerkConfigured,
        databaseConfigured,
        previewMode: !clerkConfigured || !databaseConfigured || !userId,
        authenticated: Boolean(userId),
        user: null,
        accessGranted: true,
        learningGoal: null,
        stats: {
          completedExams: 0,
          averageScore: null,
          bestScore: null,
          activeAttempts: 0,
          masteredWords: 0,
          savedWordsCount: 0,
          completedLessons: 0,
        },
        lastLessonSlug: null,
        nextAction: defaultNextAction,
      });
    }

    const now = new Date();
    const [
      user,
      accessGranted,
      learningGoal,
      attempts,
      masteredWords,
      savedWordsCount,
      dueWords,
      { lessons, listening, vocabulary },
    ] = await Promise.all([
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
      canAccessLearningLibrary(userId),
      prismadb.learningGoal.findUnique({
        where: { userId },
        select: { trackId: true, targetDate: true },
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
          exam: { select: { examType: true, title: true, slug: true } },
        },
      }),
      prismadb.vocabularyProgress.count({
        where: { userId, masteryLevel: 5 },
      }),
      prismadb.savedCourseWord.count({ where: { userId } }),
      prismadb.vocabularyProgress.count({
        where: { userId, nextReviewAt: { lte: now }, vocabulary: { archivedAt: null } },
      }),
      loadStudyNextProgress(userId, tracks),
    ]);

    const active = attempts.find(a => a.exam.examType === "HSK_MOCK" &&
      a.status === "IN_PROGRESS" && a.expiresAt > now);
    const progress = summarizeLearnerProgress(
      attempts
        .filter((a) => a.exam.examType === "HSK_MOCK")
        .map((a) => ({ ...a, score: Number(a.score) })),
      now,
    );

    const { completedLessons } = summarizeCourseLearningProgress(lessons, catalog.trackList);
    const resume = findCourseResume(lessons, catalog.lessons, catalog.trackList, tracks);
    const lastVisit = lessons.find(row => row.lessonSlug === resume?.lastLessonSlug);
    const lesson = resume && lastVisit ? { resume, updatedAt: lastVisit.updatedAt } : null;
    const nextAction = chooseStudyAction({
      lesson,
      listening, vocabulary, firstLesson: defaultNextAction,
    });

    return mobileJson({
      clerkConfigured,
      databaseConfigured,
      previewMode: false,
      authenticated: true,
      user,
      accessGranted,
      learningGoal: learningGoal
        ? {
            trackId: learningGoal.trackId,
            targetDate: learningGoal.targetDate
              ? learningGoal.targetDate.toISOString().slice(0, 10)
              : null,
          }
        : null,
      lastLessonSlug: resume?.lastLessonSlug ?? null,
      courseAction: chooseStudyAction({ lesson, listening: null, vocabulary: null, firstLesson: defaultNextAction }),
      activeExam: active && accessGranted ? {
        attemptId: active.id, slug: active.exam.slug, title: active.exam.title,
        expiresAt: active.expiresAt.toISOString(),
      } : null,
      stats: {
        dueWords,
        completedExams: progress.completed,
        averageScore: progress.averageScore,
        bestScore: progress.bestScore,
        activeAttempts: progress.active,
        masteredWords,
        savedWordsCount,
        completedLessons,
      },
      nextAction,
    });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load your learning overview.");
  }
}
