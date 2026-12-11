import { requireAdmin } from "@/lib/admin-auth";
import Link from "next/link";
import { activeLearningMembershipWhere } from "@/lib/learning-access-policy";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  await requireAdmin();
  const [users, activeMemberships, exams, attempts, vocabItems] = await Promise.all([
    prismadb.user.count({ where: { deletedAt: null } }),
    prismadb.user.count({ where: { deletedAt: null, memberships: { some: activeLearningMembershipWhere() } } }),
    prismadb.exam.count(),
    prismadb.examAttempt.count(),
    prismadb.vocabularyItem.count(),
  ]);

  const metrics = [
    { label: "Learners", value: users },
    { label: "Learners with Manual Library Grants", value: activeMemberships },
    { label: "HSK Exams & Quizzes", value: exams },
    { label: "Exam Attempts", value: attempts },
    { label: "Vocabulary Items", value: vocabItems },
  ];

  return (
    <main className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
      <h1 className="text-3xl font-black text-ink">Mandario Overview</h1>
      <Link className="mt-4 inline-block font-bold text-vermilion-600" href="/admin/users" prefetch={false}>
        Review learners and manual grants →
      </Link>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {metrics.map((m) => (
          <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm" key={m.label}>
            <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">{m.label}</p>
            <p className="mt-2 text-3xl font-black text-ink">{m.value}</p>
          </div>
        ))}
      </div>
    </main>
  );
}
