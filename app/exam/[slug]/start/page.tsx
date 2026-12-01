import { GlowingExamCard } from "@/components/exam/GlowingExamCard";
import { ExamPaintedBackground } from "@/components/exam/ExamPaintedBackground";
import { beginExam } from "./actions";
import { formatPaperTime, paperDuration, parsePaperConfig } from "@/lib/hsk-paper";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, Clock, Layers } from "lucide-react";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { canAccessLearningLibrary } from "@/lib/course-membership";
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
      questions: { select: { section: true } },
    },
  });

  if (!exam) {
    notFound();
  }

  if (!(await canAccessLearningLibrary(userId))) {
    redirect("/profile");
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

  const paperConfig = parsePaperConfig(exam.paperConfig);
  const listeningCount = exam.questions.filter(question => question.section === "LISTENING").length;
  const readingCount = exam.questions.filter(question => question.section === "READING").length;
  const writingCount = exam.questions.filter(question => question.section === "WRITING").length;

  return (
    <main className="exam-start-page relative isolate min-h-screen overflow-hidden bg-paper px-5 py-16 sm:px-8">
      <ExamPaintedBackground />
      <div className="relative z-10 mx-auto max-w-2xl">
      <GlowingExamCard>
        <p className="text-xs font-bold uppercase tracking-widest text-pink-200">
          {existingAttempt ? "Ready to retake" : "Ready to begin"}
        </p>
        <h1 className="mt-3 text-3xl font-medium tracking-tight text-white">{exam.title}</h1>
        <div className="mt-6 flex flex-wrap gap-6 text-sm font-semibold text-gray-400">
          <span className="inline-flex items-center gap-2">
            <Clock size={16} /> {exam.duration} minutes
          </span>
          <span className="inline-flex items-center gap-2">
            <Layers size={16} /> {exam.questionCount} questions
          </span>
        </div>
        <p className="mt-5 text-sm leading-6 text-gray-400">
          Once you start, the countdown timer begins immediately. Your answers are saved
          automatically and backed up locally so you can safely refresh or resume if needed.
        </p>

        {paperConfig ? <div className="mt-5 rounded-2xl border border-white/10 bg-white/5 p-5 text-sm leading-6 text-gray-300">
          <p className="font-bold">{formatPaperTime(paperDuration(paperConfig))} {/^hsk-[34]-/.test(exam.slug) && writingCount === 0 ? "listening and reading practice" : "full paper"}</p>
          <p>{listeningCount} listening questions in {formatPaperTime(paperConfig.listeningSeconds)}, {formatPaperTime(paperConfig.transferSeconds)} to check listening answers, then {readingCount} reading questions in {formatPaperTime(paperConfig.readingSeconds)}{writingCount && paperConfig.writingSeconds ? `, followed by ${writingCount} writing questions in ${formatPaperTime(paperConfig.writingSeconds)}` : ""}. Total time: {formatPaperTime(paperDuration(paperConfig))}.</p>
          <p className="mt-2">Use headphones. Press Play / retry timed audio as soon as the exam opens. Audio resumes at the current exam time; the clock continues during connection problems. Listening locks when reading starts. Printed pinyin is retained. Your result is a practice accuracy score, not an official scaled HSK score.</p>
        </div> : null}
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <form action={beginExam.bind(null, exam.slug)}>
            <button type="submit" className="inline-flex items-center gap-2 rounded-full bg-[#e44747] px-7 py-3.5 text-base font-bold text-white transition hover:brightness-95">
              {existingAttempt ? "Begin Retake" : "Begin Exam"} <ArrowRight size={18} />
            </button>
          </form>
          <Link className="text-sm font-semibold text-gray-300 hover:text-white" href={`/exam/${exam.slug}`}>
            Cancel
          </Link>
        </div>
      </GlowingExamCard>
      </div>
    </main>
  );
}
