import { isDatabaseConfigured } from "@/lib/env-flags";
import { parsePaperConfig } from "@/lib/hsk-paper";
import { findUnitCheckpointBySlug } from "@/lib/unit-checkpoints";
import { mobileExamSelect, mobileExamSummary } from "@/lib/mobile-exam-catalog";
import {
  getOptionalMobileUserId,
  mobileErrorResponse,
  mobileJson,
} from "@/lib/mobile-api";
import { previewCategories, previewCheckpointExam } from "@/lib/preview-data";
import { prismadb } from "@/lib/prismadb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const dbEnabled = isDatabaseConfigured();
    const userId = await getOptionalMobileUserId();

    if (!dbEnabled) {
      for (const cat of previewCategories) {
        const match = cat.exams.find((e) => e.slug === slug);
        if (match) {
          return mobileJson({
            exam: { ...mobileExamSummary(match), category: { name: cat.name, slug: cat.slug } },
            listening: null,
            activeAttempt: null,
            previewMode: true,
          });
        }
      }
      const checkpoint = findUnitCheckpointBySlug(slug);
      if (!checkpoint) return mobileJson({ error: "Exam not found." }, 404);
      return mobileJson({
        exam: { ...previewCheckpointExam(checkpoint), paper: null },
        activeAttempt: null,
        listening: null,
        previewMode: true,
      });
    }

    const exam = await prismadb.exam.findUnique({
      where: { slug },
      select: {
        ...mobileExamSelect,
        ...(userId ? { _count: { select: { attempts: { where: { userId } } } } } : {}),
        questions: { select: { section: true } },
        category: { select: { name: true, slug: true } },
      },
    });

    if (!exam) {
      return mobileJson({ error: "Exam not found." }, 404);
    }

    const activeAttempt = userId
      ? await prismadb.examAttempt.findFirst({
          where: {
            userId,
            examId: exam.id,
            status: "IN_PROGRESS",
            expiresAt: { gt: new Date() },
          },
          select: { id: true, expiresAt: true },
        })
      : null;

    const { questions, _count, ...summary } = exam;
    const paper = parsePaperConfig(exam.paperConfig);
    return mobileJson({
      exam: mobileExamSummary(summary, questions),
      // Whitelist only learner-facing fields, never the internal source digest.
      listening: paper ? {
        audioUrl: paper.audioUrl, listeningSeconds: paper.listeningSeconds,
        transferSeconds: paper.transferSeconds, readingSeconds: paper.readingSeconds,
        writingSeconds: paper.writingSeconds,
      } : null,
      hasPreviousAttempt: Boolean(activeAttempt || _count?.attempts),
      activeAttempt: activeAttempt
        ? {
            attemptId: activeAttempt.id,
            expiresAt: activeAttempt.expiresAt.toISOString(),
          }
        : null,
      previewMode: !userId,
    });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load exam details.");
  }
}
