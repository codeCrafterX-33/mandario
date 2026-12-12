import { parsePage } from "@/lib/pagination";
import { completedExamPractice } from "@/lib/completed-exam-practice";
import {
  mobileErrorResponse,
  mobileJson,
  requireMobileUserId,
} from "@/lib/mobile-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const userId = await requireMobileUserId();
    const page = parsePage(new URL(request.url).searchParams.get("page") ?? undefined);
    const pageSize = 10;
    const rows = await completedExamPractice(userId, {
      OR: [{ incorrectCount: { gt: 0 } }, { reviewQuestionIds: { isEmpty: false } }],
    }, { take: pageSize + 1, skip: (page - 1) * pageSize });
    const items = rows.slice(0, pageSize).flatMap(attempt => attempt.review.questions
      .filter(question => question.status === "incorrect" || attempt.flags.includes(question.id))
      .map(question => ({
        attemptId: attempt.id, examTitle: attempt.title, databaseId: question.databaseId,
        question: question.question, explanation: question.explanation,
      })));
    return mobileJson({ items, page, hasNext: rows.length > pageSize });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load review queue.");
  }
}
