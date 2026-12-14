import { getExamCardProgress } from "@/lib/exam-card-progress";
import { isDatabaseConfigured } from "@/lib/env-flags";
import { mobileExamSelect, mobileExamSummary } from "@/lib/mobile-exam-catalog";
import type { SectionCount } from "@/lib/hsk-paper-scope";
import {
  getOptionalMobileUserId,
  mobileErrorResponse,
  mobileJson,
} from "@/lib/mobile-api";
import { previewCategories } from "@/lib/preview-data";
import { elementaryCategory } from "@/lib/unit-checkpoints";
import { prismadb } from "@/lib/prismadb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const dbEnabled = isDatabaseConfigured();
    const userId = await getOptionalMobileUserId();

    if (!dbEnabled) {
      return mobileJson({
        categories: previewCategories.map((cat) => ({
          ...cat,
          exams: cat.exams.map((exam) => mobileExamSummary(exam)),
        })),
        activeAttemptsByExamId: {},
        previewMode: true,
      });
    }

    const [categories, attempts] = await Promise.all([
      prismadb.examCategory.findMany({
        where: { slug: { not: elementaryCategory.slug } },
        orderBy: [{ hskLevel: "asc" }, { name: "asc" }],
        include: {
          exams: {
            orderBy: [{ hskLevel: "asc" }, { title: "asc" }],
            select: mobileExamSelect,
          },
        },
      }),
      userId
        ? prismadb.examAttempt.findMany({
            where: { userId },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            select: {
              id: true,
              examId: true,
              expiresAt: true,
              status: true,
              score: true,
            },
          })
        : Promise.resolve([]),
    ]);

    // One aggregate for all papers, not a fetch of every exam question.
    const paperIds = categories.flatMap((cat) =>
      cat.exams.filter((exam) => exam.paperConfig).map((exam) => exam.id),
    );
    const counts = paperIds.length
      ? await prismadb.question.groupBy({
          by: ["examId", "section"],
          where: { examId: { in: paperIds } },
          _count: { _all: true },
        })
      : [];
    const sections = new Map<string, SectionCount[]>();
    for (const { examId, section, _count } of counts) {
      const rows = sections.get(examId) ?? [];
      rows.push({ section, count: _count._all });
      sections.set(examId, rows);
    }

    const now = new Date();
    const byExam = new Map<string, typeof attempts>();
    for (const attempt of attempts) {
      const group = byExam.get(attempt.examId) ?? [];
      group.push(attempt);
      byExam.set(attempt.examId, group);
    }
    const progressByExamId = Object.fromEntries(
      Array.from(byExam, ([id, rows]) => [id, getExamCardProgress(rows, now)]),
    );
    const activeAttemptsByExamId = Object.fromEntries(
      attempts
        .filter((a) => a.status === "IN_PROGRESS" && a.expiresAt > now)
        .map((a) => [
          a.examId,
          { attemptId: a.id, expiresAt: a.expiresAt.toISOString() },
        ]),
    );

    return mobileJson({
      categories: categories.map((cat) => ({
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        hskLevel: cat.hskLevel,
        exams: cat.exams.map((exam) =>
          mobileExamSummary(exam, sections.get(exam.id)),
        ),
      })),
      activeAttemptsByExamId,
      progressByExamId,
      previewMode: !userId,
    });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load exams.");
  }
}
