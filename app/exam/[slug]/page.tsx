import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { ArrowRight, Clock, Layers, ShieldCheck } from "lucide-react";
import { canAccessMockExam } from "@/lib/course-membership";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

export default async function ExamDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const exam = await prismadb.exam.findUnique({
    where: { slug },
    include: {
      category: { select: { name: true, slug: true } },
    },
  });

  if (!exam) {
    notFound();
  }

  const { userId } = await auth();
  const isFree = Number(exam.price) === 0;
  const hasAccess = userId && (await canAccessMockExam(userId, exam.id));
  const existingAttempt = userId && hasAccess
    ? await prismadb.examAttempt.findFirst({
        where: { userId, examId: exam.id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: { id: true, status: true, score: true },
      })
    : null;

  return (
    <main className="min-h-screen bg-paper px-5 py-16 sm:px-8">
      <div className="mx-auto max-w-4xl">
        <Link
          className="text-sm font-bold text-vermilion-600 hover:text-vermilion-700"
          href={exam.hskLevel ? `/hsk-exams/level-${exam.hskLevel}` : `/hsk-exams/${exam.category.slug}`}
        >
          ← {exam.hskLevel ? `HSK ${exam.hskLevel}` : exam.category.name}
        </Link>

        <div className="mt-6 rounded-[2rem] border border-zinc-200 bg-white p-8 shadow-sm sm:p-10">
          <div className="flex flex-wrap items-center gap-3">
            {exam.hskLevel ? (
              <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-bold text-zinc-700">
                HSK {exam.hskLevel}
              </span>
            ) : null}
            <span className="rounded-full bg-jade-100 px-3 py-1 text-xs font-bold text-jade-700">
              {isFree ? "Free" : hasAccess ? "Access granted" : "Approval required"}
            </span>
            {exam.allowPinyinToggle ? (
              <span className="rounded-full bg-vermilion-50 px-3 py-1 text-xs font-bold text-vermilion-700">
                Pinyin Toggle Enabled
              </span>
            ) : null}
          </div>

          <h1 className="mt-5 text-3xl font-black tracking-tight text-ink sm:text-5xl">
            {exam.title}
          </h1>

          <div className="mt-6 flex flex-wrap gap-6 text-sm font-semibold text-zinc-600">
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

          <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-zinc-100 pt-8">
            {existingAttempt && existingAttempt.status !== "IN_PROGRESS" ? (
              <Link
                className="inline-flex items-center gap-2 rounded-full bg-jade-600 px-7 py-3.5 text-base font-bold text-white transition hover:bg-jade-700"
                href={`/results/${existingAttempt.id}`}
              >
                View Results ({Number(existingAttempt.score)}%) <ArrowRight size={18} />
              </Link>
            ) : hasAccess ? (
              <Link
                className="inline-flex items-center gap-2 rounded-full bg-vermilion-500 px-7 py-3.5 text-base font-bold text-white transition hover:bg-vermilion-600"
                href={existingAttempt ? `/exam/${exam.slug}/attempt` : `/exam/${exam.slug}/start`}
              >
                {existingAttempt ? "Resume Exam" : "Start Exam"} <ArrowRight size={18} />
              </Link>
            ) : (
              <Link
                className="inline-flex items-center gap-2 rounded-full bg-ink px-7 py-3.5 text-base font-bold text-white transition hover:bg-vermilion-600"
                href={userId ? "/profile/access" : `/sign-in?redirect_url=/exam/${exam.slug}`}
              >
                {userId ? "Check learning access" : isFree ? "Sign in to start" : "Sign in for access"} <ArrowRight size={18} />
              </Link>
            )}
            {hasAccess && existingAttempt && existingAttempt.status !== "IN_PROGRESS" ? <Link className="inline-flex items-center rounded-full bg-[#e44747] px-7 py-3.5 font-bold text-white" href={`/exam/${exam.slug}/start`}>Retake Exam</Link> : null}
          </div>
        </div>
      </div>
    </main>
  );
}
