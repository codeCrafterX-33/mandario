import Link from "next/link";
import { redirect } from "next/navigation";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { availableWithoutMembershipWhere } from "@/lib/learning-access-policy";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

export default async function ProfileProgressPage() {
  const userId = await syncCurrentClerkUser();
  if (!userId) redirect("/sign-in?redirect_url=/profile/progress");

  const now = new Date();
  const fullAccess = await canAccessLearningLibrary(userId);
  const attempts = await prismadb.examAttempt.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    include: {
      exam: { select: { title: true, slug: true, hskLevel: true } },
    },
  });

  const accessibleIds = new Set((await prismadb.exam.findMany({
    where: fullAccess ? {} : availableWithoutMembershipWhere(userId),
    select: { id: true },
  })).map((exam) => exam.id));

  return (
    <main className="min-h-screen bg-paper px-5 py-16 sm:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <Link className="text-sm font-bold text-vermilion-600" href="/profile">
          ← Back to Profile
        </Link>
        <h1 className="text-3xl font-black text-ink">Exam Progress</h1>

        {attempts.length === 0 ? (
          <div className="rounded-3xl border border-zinc-200 bg-white p-8 text-center">
            <p className="text-sm text-zinc-600">You have not started any exams yet.</p>
            <Link
              className="mt-4 inline-block rounded-full bg-vermilion-500 px-5 py-2.5 text-sm font-bold text-white"
              href="/hsk-exams"
            >
              Browse HSK Exams
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {attempts.map((attempt) => {
              const allowed = accessibleIds.has(attempt.examId);
              const completed = attempt.status !== "IN_PROGRESS";
              const expired = !completed && attempt.expiresAt <= now;
              return (
              <div
                className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm"
                key={attempt.id}
              >
                <div>
                  <p className="text-xs font-bold uppercase text-vermilion-600">
                    {attempt.exam.hskLevel ? `HSK ${attempt.exam.hskLevel}` : "Exam"} · {completed ? "Completed" : expired ? "Time ended" : "In progress"}
                  </p>
                  <h2 className="mt-1 text-lg font-bold text-ink">{attempt.exam.title}</h2>
                  <p className="mt-1 text-xs text-zinc-500">
                    {completed ? `Score: ${Number(attempt.score)}% (${attempt.correctCount} correct)` : expired ? "Open to finalize results" : `Deadline: ${attempt.expiresAt.toISOString().slice(0, 16).replace("T", " ")} UTC`}
                  </p>
                </div>

                <Link
                  className="rounded-full bg-ink px-5 py-2 text-xs font-bold text-white hover:bg-vermilion-600"
                  href={
                    !allowed ? "/profile/access" : attempt.status === "IN_PROGRESS"
                      ? `/exam/${attempt.exam.slug}/attempt`
                      : `/results/${attempt.id}`
                  }
                >
                  {!allowed ? "Check access" : completed ? "View Results" : expired ? "Finalize Results" : "Resume"}
                </Link>
              </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
