import Link from "next/link";
import { redirect } from "next/navigation";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { isCurrentUserAdmin } from "@/lib/admin-auth";
import { activeLearningMembershipWhere } from "@/lib/learning-access-policy";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

export default async function ProfileAccessPage() {
  const userId = await syncCurrentClerkUser();
  if (!userId) redirect("/sign-in?redirect_url=/profile/access");

  const [memberships, grants, isAdmin] = await Promise.all([
    prismadb.courseMembership.findMany({
      where: { userId, ...activeLearningMembershipWhere() },
      orderBy: { endsAt: "desc" },
    }),
    prismadb.examAccessGrant.findMany({
      where: { userId },
      include: { exam: { select: { title: true, slug: true } } },
    }),
    isCurrentUserAdmin(),
  ]);
  const fullAccess = isAdmin || memberships.length > 0;

  return (
    <main className="min-h-screen bg-paper px-5 py-16 sm:px-8">
      <div className="mx-auto max-w-4xl space-y-8">
        <div>
          <Link className="text-sm font-bold text-vermilion-600" href="/profile">
            ← Back to Profile
          </Link>
          <h1 className="mt-3 text-3xl font-black text-ink">Learning Access</h1>
        </div>

        <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-ink">
            {fullAccess ? "Full learning access" : grants.length ? "Individual exam access" : "Awaiting access approval"}
          </h2>
          <p className="mt-2 text-sm text-zinc-600">
            {fullAccess
              ? "You can use all exams, quizzes, and vocabulary practice."
              : grants.length
                ? "You can take free exams and the exams listed below. An administrator can grant full learning access."
                : "Your account is ready. You can take free exams now. Restricted exams and vocabulary require administrator approval."}
          </p>
          <div className="mt-4 flex gap-4 text-sm font-bold text-vermilion-600">
            <Link href="/hsk-exams">Browse exams</Link>
            {fullAccess && <Link href="/vocabulary">Open vocabulary</Link>}
          </div>
          {isAdmin && (
            <Link className="mt-4 inline-block text-sm font-bold text-vermilion-600" href="/admin">
              Open admin dashboard
            </Link>
          )}
          {memberships.length > 0 && (
            <div className="mt-4 space-y-3">
              {memberships.map((m) => (
                <div
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-200 p-4"
                  key={m.id}
                >
                  <div>
                    <p className="font-bold text-ink">Full learning access</p>
                    <p className="text-xs text-zinc-500">
                      Ends: {m.endsAt ? m.endsAt.toISOString().slice(0, 10) + " UTC" : "Ongoing"}
                    </p>
                  </div>
                  <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-bold text-zinc-700">
                    {m.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-ink">Individual Exam Grants</h2>
          {grants.length === 0 ? (
            <p className="mt-4 text-sm text-zinc-600">No individual exam grants.</p>
          ) : (
            <div className="mt-4 space-y-2">
              {grants.map((grant) => (
                <Link
                  className="block rounded-xl border border-zinc-200 p-3 text-sm font-semibold text-ink hover:bg-zinc-50"
                  href={`/exam/${grant.exam.slug}`}
                  key={grant.id}
                >
                  {grant.exam.title}
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
