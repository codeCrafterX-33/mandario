import Link from "next/link";
import { notFound } from "next/navigation";
import { updateLearningAccess } from "@/app/admin/users/actions";
import { requireAdmin } from "@/lib/admin-auth";
import { activeLearningMembershipWhere } from "@/lib/learning-access-policy";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

const messages = new Map<string, string>([
  ["membership-granted", "Full learning access granted."],
  ["membership-revoked", "Full learning access revoked. Free exams and individual grants remain available."],
  ["already-active", "This learner already has active full learning access."],
  ["no-membership", "This learner has no full learning access to revoke."],
  ["exam-granted", "Individual exam access granted."],
  ["exam-revoked", "Individual exam grant removed. Full learning access still covers this exam when active."],
  ["no-exam-grant", "This learner has no matching individual exam grant."],
  ["missing-exam", "This exam is no longer available."],
  ["free-exam", "This exam is already available to every signed-in learner."],
  ["invalid", "Choose a valid access duration or exam."],
  ["failed", "Access could not be updated. Try again."],
]);

const buttonClass = "rounded-full bg-ink px-4 py-2 text-sm font-bold text-white";
const revokeClass = "rounded-full border border-vermilion-600 px-4 py-2 text-sm font-bold text-vermilion-700";

export default async function AdminLearnerPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ result?: string }>;
}) {
  await requireAdmin();
  const { userId } = await params;
  const { result } = await searchParams;
  const learner = await prismadb.user.findUnique({
    where: { id: userId, deletedAt: null },
    select: {
      email: true,
      firstName: true,
      lastName: true,
      memberships: { where: activeLearningMembershipWhere(), select: { id: true, endsAt: true } },
      examGrants: {
        select: { examId: true, exam: { select: { title: true } } },
        orderBy: { exam: { title: "asc" } },
      },
    },
  });
  if (!learner) notFound();

  const exams = await prismadb.exam.findMany({
    where: { price: { not: 0 }, accessGrants: { none: { userId } } },
    select: { id: true, title: true },
    orderBy: { title: "asc" },
  });
  const name = [learner.firstName, learner.lastName].filter(Boolean).join(" ");
  const action = updateLearningAccess.bind(null, userId);
  const message = result && messages.get(result);

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-5 py-12 sm:px-8">
      <Link className="text-sm font-bold text-vermilion-600" href="/admin/users" prefetch={false}>← Learners &amp; Access Grants</Link>
      <header>
        <h1 className="text-3xl font-black text-ink">{name || learner.email || userId}</h1>
        <p className="text-sm text-zinc-600">{learner.email ?? userId}</p>
      </header>
      {message && <p className="rounded-xl bg-zinc-100 p-4 text-sm font-semibold" role="status">{message}</p>}

      <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6">
        <h2 className="text-lg font-bold text-ink">Full Learning Access</h2>
        {learner.memberships.length ? (
          <>
            <ul className="space-y-1 text-sm text-zinc-600">
              {learner.memberships.map(({ id, endsAt }) => (
                <li key={id}>{endsAt ? `Expires ${endsAt.toISOString().slice(0, 16).replace("T", " ")} UTC` : "No expiry"}</li>
              ))}
            </ul>
            <form action={action}>
              <button className={revokeClass} name="operation" value="revoke-membership">Revoke Full Access</button>
            </form>
          </>
        ) : (
          <form action={action} className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-sm font-semibold">
              Access duration
              <select className="rounded-xl border border-zinc-300 px-3 py-2" name="months">
                <option value="1">1 month</option>
                <option value="3">3 months</option>
                <option value="6">6 months</option>
              </select>
            </label>
            <button className={buttonClass} name="operation" value="grant-membership">Grant Full Access</button>
          </form>
        )}
      </section>

      <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6">
        <h2 className="text-lg font-bold text-ink">Individual Exam Grants</h2>
        {learner.examGrants.length === 0 && <p className="text-sm text-zinc-600">No individual grants.</p>}
        <ul className="space-y-2">
          {learner.examGrants.map(({ examId, exam }) => (
            <li className="flex flex-wrap items-center justify-between gap-3" key={examId}>
              <span className="text-sm font-semibold">{exam.title}</span>
              <form action={action}>
                <input name="examId" type="hidden" value={examId} />
                <button aria-label={`Revoke access to ${exam.title}`} className={revokeClass} name="operation" value="revoke-exam">Revoke</button>
              </form>
            </li>
          ))}
        </ul>
        {exams.length > 0 && (
          <form action={action} className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-sm font-semibold">
              Restricted exam
              <select className="rounded-xl border border-zinc-300 px-3 py-2" name="examId">
                {exams.map((exam) => <option key={exam.id} value={exam.id}>{exam.title}</option>)}
              </select>
            </label>
            <button className={buttonClass} name="operation" value="grant-exam">Grant Exam Access</button>
          </form>
        )}
      </section>
    </main>
  );
}
