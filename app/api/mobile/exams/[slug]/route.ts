import { isDatabaseConfigured } from "@/lib/env-flags";
import { parsePaperConfig } from "@/lib/hsk-paper";
import { findHskUnitCheckpointBySlug, getHskCheckpointCategory } from "@/lib/hsk-unit-checkpoints";
import { mobileExamSelect, mobileExamSummary } from "@/lib/mobile-exam-catalog";
import {
  getOptionalMobileUserId,
  mobileErrorResponse,
  mobileJson,
} from "@/lib/mobile-api";
import { previewCategories } from "@/lib/preview-data";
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
      const checkpoint = findHskUnitCheckpointBySlug(slug);
      if (!checkpoint) return mobileJson({ error: "Exam not found." }, 404);
      const category = getHskCheckpointCategory(checkpoint.hskLevel);
      return mobileJson({
        exam: {
          id: slug, slug, title: checkpoint.title, price: checkpoint.price,
          hskLevel: checkpoint.hskLevel, duration: checkpoint.duration,
          questionCount: checkpoint.questions.length, examType: checkpoint.examType,
          allowPinyinToggle: checkpoint.allowPinyinToggle, subjects: checkpoint.subjects,
          category: { name: category.name, slug: category.slug }, paper: null,
        },
        activeAttempt: null,
        listening: null,
        previewMode: true,
      });
    }

    const exam = await prismadb.exam.findUnique({
      where: { slug },
      select: {
        ...mobileExamSelect,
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

    const { questions, ...summary } = exam;
    const paper = parsePaperConfig(exam.paperConfig);
    return mobileJson({
      exam: mobileExamSummary(summary, questions),
      listening: paper ? { audioUrl: paper.audioUrl, listeningSeconds: paper.listeningSeconds } : null,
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
