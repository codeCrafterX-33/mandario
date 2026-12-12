import { EXAM_HISTORY_PAGE_SIZE, examHistoryWhere, parseExamHistoryQuery } from "@/lib/exam-history";
import { mobileErrorResponse, mobileJson, requireMobileUserId } from "@/lib/mobile-api";
import { prismadb } from "@/lib/prismadb";

export async function GET(request: Request) {
  try {
    const userId = await requireMobileUserId();
    const params = new URL(request.url).searchParams;
    const filter = parseExamHistoryQuery(Object.fromEntries(params));
    const now = new Date();
    const where = examHistoryWhere(userId, filter.status, filter.level, now);
    const count = await prismadb.examAttempt.count({ where });
    const pages = Math.max(1, Math.ceil(count / EXAM_HISTORY_PAGE_SIZE));
    const page = Math.min(filter.page, pages);
    const attempts = await prismadb.examAttempt.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * EXAM_HISTORY_PAGE_SIZE,
      take: EXAM_HISTORY_PAGE_SIZE,
      select: {
        id: true, status: true, score: true, expiresAt: true,
        exam: { select: { title: true, slug: true, hskLevel: true } },
      },
    });
    return mobileJson({ page, pages, attempts: attempts.map(({ score, ...attempt }) => ({
      ...attempt,
      score: Number(score),
      expiresAt: attempt.expiresAt.toISOString(),
    })) });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load exam history.");
  }
}
