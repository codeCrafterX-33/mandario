import { Suspense } from "react";
import { WebScreenSkeleton } from "@/components/ui/WebScreenSkeleton";
import Link from "next/link";
import { LearningProgressSummary } from "@/components/profile/LearningProgressSummary";
import { LearningGoalCard } from "@/components/profile/LearningGoalCard";
import { LaoshiMessage } from "@/components/mascot/LaoshiMessage";
import { redirect } from "next/navigation";
import { ArrowUpRight, BookOpen } from "lucide-react";
import { isCurrentUserAdmin } from "@/lib/admin-auth";
import { GlowingExamCard } from "@/components/exam/GlowingExamCard";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { summarizeHskLearningPath, summarizeLearnerProgress } from "@/lib/learner-dashboard";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

const metricGrid = "grid grid-cols-2 gap-4 lg:grid-cols-4";
const panel = "rounded-3xl border border-zinc-200/80 bg-white/80 p-6 shadow-sm backdrop-blur-sm sm:p-8";
const linkClass = "inline-flex items-center gap-2 text-sm font-bold text-vermilion-600 hover:text-vermilion-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4";

export default async function ProfilePage() {
  const userId = await syncCurrentClerkUser();
  if (!userId) redirect("/sign-in?redirect_url=/profile");

  const fullAccess = await canAccessLearningLibrary(userId);
  // A single request-local snapshot keeps counts, resume and recent deadlines consistent.
  const exams = readExamDashboard(userId);

  return (
    <main
      className="min-h-screen px-5 py-12 sm:px-8 sm:py-16"
      style={{
        backgroundImage: "linear-gradient(rgba(250, 247, 242, 0.2), rgba(250, 247, 242, 0.2)), url('/images/mandario/profile-ink-landscape.webp')",
        backgroundAttachment: "fixed",
        backgroundPosition: "center",
        backgroundSize: "cover",
      }}
    >
      <div className="mx-auto max-w-7xl space-y-10">
        <header className="flex flex-wrap items-end justify-between gap-6 border-b border-zinc-300/70 pb-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-vermilion-600">Your learning dashboard</p>
            <h1 className="mt-3 text-4xl font-black tracking-tight text-ink sm:text-5xl">
              <Suspense fallback="Welcome back."><Greeting userId={userId} /></Suspense>
            </h1>
          </div>
        </header>

        <nav aria-label="Dashboard" className="flex flex-wrap gap-x-6 gap-y-3 text-sm font-bold text-vermilion-600">
          <Link href="/profile/progress" prefetch={false}>Your progress</Link>
          <Link href="/profile/review" prefetch={false}>Review queue</Link>
          <Link href="/profile/notes" prefetch={false}>My Study Notes</Link>
          <Link href="/learn/revision" prefetch={false}>Lesson revision</Link>
          <Link href="/profile/settings" prefetch={false}>Account settings</Link>
          <Suspense fallback={null}><AdminLink /></Suspense>
        </nav>

        <Suspense fallback={<WebScreenSkeleton variant="summary" label="Loading your learning goal" />}>
          <LearningGoalCard userId={userId} />
        </Suspense>
        <Suspense fallback={<WebScreenSkeleton variant="dashboard" label="Loading your learning progress" />}>
          <LearningProgressSummary userId={userId} compact />
        </Suspense>

        <Suspense fallback={
          <div className={metricGrid}>
            {[0, 1, 2, 3].map(index => (
              <WebScreenSkeleton key={index} variant="summary" decorative={index !== 0} label="Loading exam progress" />
            ))}
          </div>
        }>
          <PerformanceSummary exams={exams} />
        </Suspense>

        <section className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <Suspense fallback={<WebScreenSkeleton variant="summary" decorative label="Loading next exam" />}>
            <NextExam exams={exams} />
          </Suspense>
          <div className={panel}>
            <BookOpen className="text-jade-600" size={25} />
            <h2 className="mt-4 text-xl font-bold text-ink">Vocabulary practice</h2>
            <p className="mt-3 text-sm leading-6 text-zinc-600">
              {fullAccess ? (
                <Suspense fallback={<WebScreenSkeleton variant="line" label="Loading vocabulary mastery" />}>
                  <VocabularyTotal userId={userId} />
                </Suspense>
              ) : "Full learning access includes flashcards, pronunciation, and recall quizzes."}
            </p>
            <Link className={`mt-5 ${linkClass}`} href={fullAccess ? "/vocabulary" : "/profile"} prefetch={false}>{fullAccess ? "Open vocabulary" : "Check access"}<ArrowUpRight size={16} /></Link>
          </div>
        </section>

        <section aria-labelledby="learning-path-title" className="space-y-5">
          <div>
            <h2 className="text-2xl font-black text-ink" id="learning-path-title">Your HSK learning path</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-600">Track completed exams at each level. Choose the level that fits your studies.</p>
          </div>
          <Suspense fallback={<WebScreenSkeleton variant="cards" count={6} decorative label="Loading HSK levels" />}>
            <LearningPath exams={exams} />
          </Suspense>
        </section>

        <section className={panel} aria-labelledby="recent-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-black text-ink" id="recent-title">Recent quizzes and exams</h2>
            <Link className={linkClass} href="/profile/progress" prefetch={false}>Full history<ArrowUpRight size={16} /></Link>
          </div>
          <Suspense fallback={<WebScreenSkeleton variant="list" className="mt-6" decorative label="Loading recent exams" />}>
            <RecentExams exams={exams} />
          </Suspense>
        </section>
      </div>
    </main>
  );
}

async function Greeting({ userId }: { userId: string }) {
  const user = await prismadb.user.findUnique({ where: { id: userId }, select: { firstName: true } });
  return user?.firstName ? `Welcome, ${user.firstName}.` : "Welcome back.";
}

async function AdminLink() {
  return await isCurrentUserAdmin() ? <Link href="/admin" prefetch={false}>Admin dashboard</Link> : null;
}

async function VocabularyTotal({ userId }: { userId: string }) {
  const vocabulary = await prismadb.vocabularyProgress.count({ where: { userId, masteryLevel: 5 } });
  return `${vocabulary} word${vocabulary === 1 ? "" : "s"} at mastery level 5. Keep practicing to strengthen recall.`;
}

async function readExamDashboard(userId: string) {
  const [attempts, exams] = await Promise.all([
    prismadb.examAttempt.findMany({
      where: { userId },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      select: {
        id: true, examId: true, status: true, score: true, expiresAt: true,
        submittedAt: true, updatedAt: true,
        exam: { select: { title: true, slug: true, hskLevel: true, examType: true } },
      },
    }),
    prismadb.exam.findMany({
      select: { id: true, title: true, slug: true, hskLevel: true, examType: true },
      orderBy: [{ hskLevel: "asc" }, { title: "asc" }, { id: "asc" }],
    }),
  ]);

  const now = new Date();
  const accessibleIds = new Set(exams.map((exam) => exam.id));
  const progress = summarizeLearnerProgress(
    attempts.filter(attempt => attempt.exam.examType === "HSK_MOCK").map((attempt) => ({ ...attempt, score: Number(attempt.score) })), now,
  );
  const attemptedIds = new Set(attempts.map((attempt) => attempt.examId));
  const resume = attempts.find((attempt) =>
    accessibleIds.has(attempt.examId) && attempt.status === "IN_PROGRESS" && attempt.expiresAt > now,
  );
  const mockExams = exams.filter(exam => exam.examType === "HSK_MOCK");
  const nextExam = mockExams.find((exam) => !attemptedIds.has(exam.id));
  const learningPath = summarizeHskLearningPath(exams, attempts);
  const metrics = [
    { label: "Completed exams", value: progress.completed },
    { label: "Average score", value: progress.averageScore === null ? "—" : `${Math.round(progress.averageScore)}%` },
    { label: "Best score", value: progress.bestScore === null ? "—" : `${Math.round(progress.bestScore)}%` },
    { label: "Active attempts", value: progress.active },
  ];
  return { metrics, resume, nextExam, learningPath, attempts, accessibleIds, now };
}

type ExamProps = { exams: ReturnType<typeof readExamDashboard> };

async function PerformanceSummary({ exams }: ExamProps) {
  const { metrics } = await exams;
  return (
    <section aria-label="Performance summary" className={metricGrid}>
      {metrics.map(({ label, value }) => (
        <GlowingExamCard key={label} variant="stat">
          <p className="text-3xl font-black tracking-tight text-white sm:text-4xl">{value}</p>
          <p className="mt-3 text-sm text-zinc-300">{label}</p>
        </GlowingExamCard>
      ))}
    </section>
  );
}

async function NextExam({ exams }: ExamProps) {
  const { resume, nextExam } = await exams;
  return (
    <div className="rounded-3xl bg-ink p-7 text-paper sm:p-9">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-300">Keep moving</p>
      <h2 className="mt-4 text-2xl font-bold">{resume ? resume.exam.title : nextExam ? nextExam.title : "Find your next challenge"}</h2>
      <p className="mt-3 max-w-lg text-sm leading-6 text-zinc-300">
        {resume ? "Continue your timed attempt before its deadline." : nextExam ? "This exam is available to you and ready to start." : "Browse the HSK collection or check your access to more practice."}
      </p>
      <Link className="mt-6 inline-flex items-center gap-3 rounded-full bg-paper px-6 py-3 text-sm font-bold text-ink hover:bg-orange-200"
        href={resume ? `/exam/${resume.exam.slug}/attempt` : nextExam ? `/exam/${nextExam.slug}` : "/hsk-exams"} prefetch={false}>
        {resume ? "Resume exam" : nextExam ? "Open exam" : "Explore HSK exams"}<ArrowUpRight size={17} />
      </Link>
    </div>
  );
}

async function LearningPath({ exams }: ExamProps) {
  const { learningPath } = await exams;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {learningPath.map(({ level, completed, total, nextSlug }) => {
        return (
          <div className={panel} key={level}>
            <h3 className="text-xl font-black text-ink">HSK {level}</h3>
            <p className="mt-3 text-sm text-zinc-600">{total ? `${completed} of ${total} available exams completed` : "No exams currently available to you"}</p>
            {total > 0 && <progress aria-label={`HSK ${level} exam completion`} className="mt-4 h-2 w-full accent-vermilion-500" value={completed} max={total} />}
            <Link className={`mt-5 ${linkClass}`} href={nextSlug ? `/exam/${nextSlug}` : "/hsk-exams"} prefetch={false}>
              {nextSlug ? "Next exam" : "Browse exams"}<ArrowUpRight size={15} />
            </Link>
          </div>
        );
      })}
    </div>
  );
}

async function RecentExams({ exams }: ExamProps) {
  const { attempts, accessibleIds, now } = await exams;
  return (
    attempts.length === 0 ? (
      <LaoshiMessage>Start a quiz or exam and you’ll see your attempt here.</LaoshiMessage>
    ) : (
      <ul className="mt-6 divide-y divide-zinc-100">
        {attempts.slice(0, 5).map((attempt) => {
          const allowed = accessibleIds.has(attempt.examId);
          const completed = attempt.status !== "IN_PROGRESS";
          const expired = !completed && attempt.expiresAt <= now;
          return (
            <li className="flex flex-wrap items-center justify-between gap-4 py-5" key={attempt.id}>
              <div>
                <p className="font-bold text-ink">{attempt.exam.title}</p>
                <p className="mt-1 text-sm text-zinc-500">
                  {completed ? `${Math.round(Number(attempt.score))}% · Completed` : expired ? "Time ended · Results pending" : "In progress"}
                  {" · "}{(attempt.submittedAt ?? attempt.updatedAt).toISOString().slice(0, 10)}
                </p>
              </div>
              <Link className={linkClass} href={!allowed ? "/profile" : completed ? `/results/${attempt.id}` : `/exam/${attempt.exam.slug}/attempt`} prefetch={false}>
                {!allowed ? "Check access" : completed ? "Review results" : expired ? "Finalize results" : "Resume"}<ArrowUpRight size={16} />
              </Link>
            </li>
          );
        })}
      </ul>
    )
  );
}
