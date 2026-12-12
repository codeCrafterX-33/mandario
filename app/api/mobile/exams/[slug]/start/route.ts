import { finalizeExpiredAttempt } from "@/lib/exam-finalization";
import { createQuestionSnapshot } from "@/lib/exam-question-snapshot";
import { storedQuestionSelect } from "@/lib/exam-questions";
import { paperDuration, parsePaperConfig } from "@/lib/hsk-paper";
import {
  mobileErrorResponse,
  mobileJson,
  requireMobileUserId,
} from "@/lib/mobile-api";
import { prismadb } from "@/lib/prismadb";
import { assertSameOrigin } from "@/lib/request-safety";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    assertSameOrigin(request);
    const userId = await requireMobileUserId();
    const { slug } = await params;

    const exam = await prismadb.exam.findUnique({
      where: { slug },
      include: {
        questions: {
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          select: storedQuestionSelect,
        },
      },
    });
    if (!exam) {
      return mobileJson({ error: "Exam not found." }, 404);
    }

    // The unique slot includes expired IN_PROGRESS rows. Score those from
    // confirmed answers first, then re-read in case another start won the slot.
    for (let retry = 0; retry < 5; retry++) {
      const active = await prismadb.examAttempt.findFirst({
        where: { userId, examId: exam.id, status: "IN_PROGRESS" },
        select: { id: true, expiresAt: true },
      });
      if (active) {
        if (active.expiresAt > new Date()) {
          return mobileJson({ attemptId: active.id, slug: exam.slug, resumed: true });
        }
        await finalizeExpiredAttempt(active.id, userId);
        continue;
      }
      const paper = parsePaperConfig(exam.paperConfig);
      const durationSeconds = paper ? paperDuration(paper) : exam.duration * 60;
      const startedAt = new Date();
      try {
        const created = await prismadb.examAttempt.create({
          data: {
            userId,
            examId: exam.id,
            answers: {},
            questionSnapshot: createQuestionSnapshot(exam.questions, paper),
            durationSeconds,
            startedAt,
            expiresAt: new Date(startedAt.getTime() + durationSeconds * 1000),
            score: 0,
            correctCount: 0,
            incorrectCount: 0,
          },
          select: { id: true },
        });
        return mobileJson({ attemptId: created.id, slug: exam.slug, resumed: false });
      } catch (error: unknown) {
        if (
          !(
            error &&
            typeof error === "object" &&
            "code" in error &&
            error.code === "P2002"
          )
        ) {
          throw error;
        }
      }
    }

    return mobileJson({ error: "The exam changed. Please try again." }, 409);
  } catch (error) {
    return mobileErrorResponse(error, "Could not start exam.");
  }
}
