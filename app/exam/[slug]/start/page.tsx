import { beginExam } from "./actions";
import { parsePaperConfig } from "@/lib/hsk-paper";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, Clock, Layers } from "lucide-react";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { canAccessMockExam } from "@/lib/course-membership";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

export default async function ExamStartPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const userId = await syncCurrentClerkUser();

  if (!userId) {
    redirect(`/sign-in?redirect_url=/exam/${slug}/start`);
  }

  const exam = await prismadb.exam.findUnique({
    where: { slug },
    select: {
      id: true,
      title: true,
      slug: true,
      duration: true,
      paperConfig: true,
      questionCount: true,
      hskLevel: true,
      subjects: true,
    },
  });

  if (!exam) {
    notFound();
  }

  if (!(await canAccessMockExam(userId, exam.id))) {
    redirect("/profile/access");
  }

  const existingAttempt = await prismadb.examAttempt.findFirst({
    where: { userId, examId: exam.id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, status: true },
  });

  if (existingAttempt) {
    if (existingAttempt.status === "IN_PROGRESS") {
      redirect(`/exam/${exam.slug}/attempt`);
    }
  }

  return (
    <main className="min-h-screen bg-paper px-5 py-16 sm:px-8">
      <div className="mx-auto max-w-2xl rounded-[2rem] border border-zinc-200 bg-white p-8 shadow-sm sm:p-10">
        <p className="text-xs font-bold uppercase tracking-widest text-vermilion-600">
          {existingAttempt ? "Ready to retake" : "Ready to begin"}
        </p>
        <h1 className="mt-3 text-3xl font-black text-ink">{exam.title}</h1>
        <div className="mt-6 flex gap-6 text-sm font-semibold text-zinc-600">
          <span className="inline-flex items-center gap-2">
            <Clock size={16} /> {exam.duration} minutes
          </span>
          <span className="inline-flex items-center gap-2">
            <Layers size={16} /> {exam.questionCount} questions
          </span>
        </div>
        <p className="mt-5 text-sm leading-6 text-zinc-600">
          Once you start, the countdown timer begins immediately. Your answers are saved
          automatically and backed up locally so you can safely refresh or resume if needed.
        </p>

        {parsePaperConfig(exam.paperConfig) ? <div className="mt-5 rounded-2xl bg-paper p-5 text-sm leading-6 text-zinc-700">
          <p className="font-bold">Original-paper simulation</p>
          <p>35 listening questions, then 3 minutes to check listening answers, then 25 reading questions in 22 minutes. The listening section follows the full recording (about 26 minutes), including instructions and repeated questions.</p>
          <p className="mt-2">Use headphones. Press Play / retry timed audio as soon as the exam opens. Audio resumes at the current exam time; the clock continues during connection problems. Listening locks when reading starts. Printed pinyin is retained. Your result is a practice accuracy score, not an official scaled HSK score.</p>
        </div> : null}
        <div className="mt-8 flex items-center gap-4">
          <form action={beginExam.bind(null, exam.slug)}>
            <button type="submit" className="inline-flex items-center gap-2 rounded-full bg-[#e44747] px-7 py-3.5 text-base font-bold text-white transition hover:brightness-95">
              {existingAttempt ? "Begin Retake" : "Begin Timed Exam"} <ArrowRight size={18} />
            </button>
          </form>
          <Link className="text-sm font-semibold text-zinc-600 hover:text-ink" href={`/exam/${exam.slug}`}>
            Cancel
          </Link>
        </div>
      </div>
    </main>
  );
}
