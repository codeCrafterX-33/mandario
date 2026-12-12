import { completedExamPractice } from "@/lib/completed-exam-practice";
import { canRetryQuestion } from "@/lib/exam-review-practice";
import { listeningReadingPracticePoints } from "@/lib/exam-scoring";
import {
  mobileErrorResponse,
  mobileJson,
  requireMobileUserId,
} from "@/lib/mobile-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ attemptId: string }> },
) {
  try {
    const userId = await requireMobileUserId();
    const { attemptId } = await params;

    const [attempt] = await completedExamPractice(
      userId,
      { id: attemptId },
      { take: 1 },
    );

    if (!attempt) {
      return mobileJson({ error: "Exam result not found." }, 404);
    }

    const practicePoints = listeningReadingPracticePoints(attempt.slug, attempt.review);
    return mobileJson({
      result: {
        ...attempt,
        practicePoints,
        isPassed: attempt.review.reviewCount ? null
          : practicePoints === null ? attempt.percentage >= 60 : practicePoints >= 120,
        retryAvailable: attempt.review.questions.some(q => canRetryQuestion(q, attempt.flags)),
        reviewedQuestionIds: [...attempt.practice.keys()],
      },
    });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load exam results.");
  }
}
