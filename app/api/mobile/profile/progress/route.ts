import { EXAM_HISTORY_PAGE_SIZE, examHistoryWhere, parseExamHistoryQuery } from "@/lib/exam-history";
import { courseTracks, hskTrackIds } from "@/lib/chinese-course";
import { completedExamPractice } from "@/lib/completed-exam-practice";
import { hskReadiness } from "@/lib/hsk-readiness";
import { mobileErrorResponse, mobileJson, requireMobileUserId } from "@/lib/mobile-api";
import { prismadb } from "@/lib/prismadb";

// Readiness follows the selected level (or the last completed mock), never
// the current history page, quiz results, or the active/expired filter.
async function skillReport(userId: string, selected: number | null) {
  const latest = selected ? null : await prismadb.examAttempt.findFirst({
    where: { userId, status: { not: "IN_PROGRESS" }, exam: { examType: "HSK_MOCK", hskLevel: { gte: 1, lte: 6 } } },
    orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
    select: { exam: { select: { hskLevel: true } } },
  });
  const level = selected ?? latest?.exam.hskLevel ?? 1;
  const mocks = await completedExamPractice(userId, { exam: { examType: "HSK_MOCK", hskLevel: level } }, { take: 5 });
  const track = hskTrackIds[level - 1];
  const lesson = courseTracks[track].lessons[0];
  const activity = (kinds: string[]) => kinds.map(kind => lesson.steps.find(step => step.kind === kind)).find(Boolean)?.id;
  return {
    level, mockCount: mocks.length, ...hskReadiness(mocks),
    practice: { track, lessonSlug: lesson.slug, readingActivity: activity(["dialogue"]), writingActivity: activity(["writing", "builder"]) },
  };
}

export async function GET(request: Request) {
  try {
    const userId = await requireMobileUserId();
    const params = new URL(request.url).searchParams;
    const filter = parseExamHistoryQuery(Object.fromEntries(params));
    const now = new Date();
    const where = examHistoryWhere(userId, filter.status, filter.level, now);
    const [count, completed, active, expired, readiness] = await Promise.all([
      prismadb.examAttempt.count({ where }),
      prismadb.examAttempt.count({ where: examHistoryWhere(userId, "completed", null, now) }),
      prismadb.examAttempt.count({ where: examHistoryWhere(userId, "active", null, now) }),
      prismadb.examAttempt.count({ where: examHistoryWhere(userId, "expired", null, now) }),
      skillReport(userId, filter.level),
    ]);
    const pages = Math.max(1, Math.ceil(count / EXAM_HISTORY_PAGE_SIZE));
    const page = Math.min(filter.page, pages);
    const attempts = await prismadb.examAttempt.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * EXAM_HISTORY_PAGE_SIZE,
      take: EXAM_HISTORY_PAGE_SIZE,
      select: {
        id: true, status: true, score: true, expiresAt: true, correctCount: true,
        exam: { select: { title: true, slug: true, hskLevel: true } },
      },
    });
    return mobileJson({ page, pages, summary: { completed, active, expired }, readiness, attempts: attempts.map(({ score, ...attempt }) => ({
      ...attempt,
      score: Number(score),
      expiresAt: attempt.expiresAt.toISOString(),
    })) });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load exam history.");
  }
}
