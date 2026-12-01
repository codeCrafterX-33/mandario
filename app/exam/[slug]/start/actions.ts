"use server";

import { redirect } from "next/navigation";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { prismadb } from "@/lib/prismadb";
import { parsePaperConfig, paperDuration } from "@/lib/hsk-paper";
import { createQuestionSnapshot } from "@/lib/exam-question-snapshot";
import { storedQuestionSelect } from "@/lib/exam-questions";

export async function beginExam(slug: string) {
  const userId = await syncCurrentClerkUser();
  if (!userId) redirect(`/sign-in?redirect_url=${encodeURIComponent(`/exam/${slug}/start`)}`);
  const exam = await prismadb.exam.findUnique({
    where: { slug },
    include: { questions: { orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: storedQuestionSelect } },
  });
  if (!exam) throw new Error("Exam not found");
  if (!(await canAccessLearningLibrary(userId))) redirect("/profile/access");
  const active = await prismadb.examAttempt.findFirst({ where: { userId, examId: exam.id, status: "IN_PROGRESS" } });
  if (!active) {
    const paper = parsePaperConfig(exam.paperConfig);
    const durationSeconds = paper ? paperDuration(paper) : exam.duration * 60;
    const startedAt = new Date();
    try {
      await prismadb.examAttempt.create({ data: {
        userId, examId: exam.id, answers: {},
        questionSnapshot: createQuestionSnapshot(exam.questions, paper),
        durationSeconds, startedAt,
        expiresAt: new Date(startedAt.getTime() + durationSeconds * 1000),
        score: 0, correctCount: 0, incorrectCount: 0,
      } });
    } catch (error: unknown) {
      // The partial unique index makes simultaneous starts resume the same attempt.
      if (!(error && typeof error === "object" && "code" in error && error.code === "P2002")) throw error;
      if (!(await prismadb.examAttempt.findFirst({ where: { userId, examId: exam.id, status: "IN_PROGRESS" } }))) throw error;
    }
  }
  redirect(`/exam/${exam.slug}/attempt`);
}
