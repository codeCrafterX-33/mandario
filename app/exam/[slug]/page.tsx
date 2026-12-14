import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { ArrowRight, Clock, Layers, ShieldCheck } from "lucide-react";
import { ExamType } from "@/generated/prisma/enums";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { checkpointReviewHref, findUnitCheckpointBySlug } from "@/lib/unit-checkpoints";
import { isDatabaseConfigured } from "@/lib/env-flags";
import { previewCheckpointExam } from "@/lib/preview-data";
import { prismadb } from "@/lib/prismadb";
import { ExamPaintedBackground } from "@/components/exam/ExamPaintedBackground";
import { GlowingExamCard } from "@/components/exam/GlowingExamCard";

export const dynamic = "force-dynamic";

export default async function ExamDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const checkpoint = findUnitCheckpointBySlug(slug);
  const preview = checkpoint && !isDatabaseConfigured() ? previewCheckpointExam(checkpoint) : null;
  const exam = preview ?? await prismadb.exam.findUnique({
    where: { slug },
    include: {
      category: { select: { name: true, slug: true } },
    },
  });

  if (!exam) {
    notFound();
  }

  const userId = preview ? null : (await auth()).userId;
  const isFree = Number(exam.price) === 0;
  const hasAccess = userId && (await canAccessLearningLibrary(userId));
  const existingAttempt = userId && hasAccess
    ? await prismadb.examAttempt.findFirst({
        where: { userId, examId: exam.id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: { id: true, status: true, score: true },
      })
    : null;

  const isCheckpoint = Boolean(checkpoint);
  const isQuiz = exam.examType !== ExamType.HSK_MOCK;
  const quizTrack = checkpoint?.hskLevel === null ? "elementary-1" : "hsk";
  const backHref = isQuiz
    ? `/quizzes?track=${quizTrack}`
    : exam.hskLevel
      ? `/hsk-exams/level-${exam.hskLevel}`
      : `/hsk-exams/${exam.category.slug}`;
  const backLabel = isQuiz
    ? "Focused Quizzes"
    : exam.hskLevel
      ? `HSK ${exam.hskLevel}`
      : exam.category.name;
  const startLabel = isCheckpoint
    ? existingAttempt
      ? "Resume Checkpoint"
      : "Start Checkpoint"
    : isQuiz
      ? existingAttempt
        ? "Resume Quiz"
        : "Start Quiz"
      : existingAttempt
        ? "Resume Exam"
        : "Start Exam";

  return (
    <main className="exam-detail-page relative isolate min-h-screen overflow-hidden bg-paper px-5 py-16 sm:px-8">
      <ExamPaintedBackground />
      <div className="relative z-10 mx-auto max-w-4xl">
        <Link
          className="text-sm font-bold text-vermilion-600 hover:text-vermilion-700"
          href={backHref}
        prefetch={false}>
          ← {backLabel}
        </Link>

        <GlowingExamCard>
          <div className="flex flex-wrap items-center gap-3">
            {exam.hskLevel ? (
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white/90">
                HSK {exam.hskLevel}
              </span>
            ) : null}
            <span className="rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-bold text-emerald-200">
              {isFree ? "Free" : hasAccess ? "Included" : "Sign-in required"}
            </span>
            {exam.allowPinyinToggle ? (
              <span className="rounded-full bg-pink-400/15 px-3 py-1 text-xs font-bold text-pink-200">
                Pinyin Toggle Enabled
              </span>
            ) : null}
          </div>

          <h1 className="mt-5 text-3xl font-medium tracking-tight text-white sm:text-5xl">
            {exam.title}
          </h1>

          <div className="mt-6 flex flex-wrap gap-6 text-sm font-normal text-gray-400">
            <span className="inline-flex items-center gap-2">
              <Clock size={16} /> {exam.duration} minutes
            </span>
            <span className="inline-flex items-center gap-2">
              <Layers size={16} /> {exam.questionCount} questions
            </span>
            <span className="inline-flex items-center gap-2">
              <ShieldCheck size={16} /> {exam.subjects.join(" · ")}
            </span>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-white/10 pt-8">
            {preview && checkpoint ? (
              <>
                <p className="text-sm text-gray-300">Preview only. Timed checkpoints require a connected account.</p>
                <Link
                  className="inline-flex items-center gap-2 rounded-full bg-jade-600 px-7 py-3.5 text-base font-bold text-white transition hover:bg-jade-700"
                  href={checkpointReviewHref(checkpoint)}
                  prefetch={false}
                >
                  Review lessons <ArrowRight size={18} />
                </Link>
              </>
            ) : existingAttempt && existingAttempt.status !== "IN_PROGRESS" ? (
              <Link
                className="inline-flex items-center gap-2 rounded-full bg-jade-600 px-7 py-3.5 text-base font-bold text-white transition hover:bg-jade-700"
                href={`/results/${existingAttempt.id}`}
              prefetch={false}>
                View Results{/^hsk-[34]-/.test(exam.slug) ? "" : ` (${Number(existingAttempt.score)}%)`} <ArrowRight size={18} />
              </Link>
            ) : hasAccess ? (
              <Link
                className="inline-flex items-center gap-2 rounded-full bg-vermilion-500 px-7 py-3.5 text-base font-bold text-white transition hover:bg-vermilion-600"
                href={existingAttempt ? `/exam/${exam.slug}/attempt` : `/exam/${exam.slug}/start`}
              prefetch={false}>
                {startLabel} <ArrowRight size={18} />
              </Link>
            ) : (
              <Link
                className="inline-flex items-center gap-2 rounded-full bg-vermilion-500 px-7 py-3.5 text-base font-bold text-white transition hover:bg-vermilion-600"
                href={userId ? "/profile" : `/sign-in?redirect_url=/exam/${exam.slug}`}
              prefetch={false}>
                {userId ? "Check learning access" : isFree ? "Sign in to start" : "Sign in for access"} <ArrowRight size={18} />
              </Link>
            )}
            {hasAccess && existingAttempt && existingAttempt.status !== "IN_PROGRESS" ? <Link className="inline-flex items-center rounded-full bg-[#e44747] px-7 py-3.5 font-bold text-white" href={`/exam/${exam.slug}/start`} prefetch={false}>Retake Exam</Link> : null}
          </div>
        </GlowingExamCard>
      </div>
    </main>
  );
}
