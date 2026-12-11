import Link from "next/link";
import { ArrowRight, BookOpen, Layers3, LibraryBig, ScrollText, UsersRound } from "lucide-react";
import { requireAdmin } from "@/lib/admin-auth";
import { activeLearningMembershipWhere } from "@/lib/learning-access-policy";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

const workspaces = [
  { label: "HSK exams", href: "/admin/exams", note: "Edit assessments and their questions.", icon: BookOpen },
  { label: "Vocabulary", href: "/admin/vocabulary", note: "Manage words, readings, and definitions.", icon: Layers3 },
  { label: "Users & grants", href: "/admin/users", note: "Review learners and manual grant records.", icon: UsersRound },
  { label: "Audit logs", href: "/admin/audit-logs", note: "Read the record of administrative actions.", icon: ScrollText },
];
const numbers = new Intl.NumberFormat("en");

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
    { label: "HSK exams & quizzes", value: exams },
    { label: "Exam attempts", value: attempts },
    { label: "Vocabulary items", value: vocabItems },
  ];

  return (
    <main className="admin-overview">
      <header className="admin-overview__hero">
        <div className="admin-overview__intro">
          <p className="admin-eyebrow">Mandario · Administration</p>
          <h1>Admin overview</h1>
          <p className="admin-overview__lede">Edit the Chinese curriculum, manage assessments, and review learner activity.</p>
          <Link className="admin-overview__primary" href="/admin/lessons" prefetch={false}>
            <LibraryBig size={17} aria-hidden="true" /> Open course lessons <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <div className="admin-overview__painting" aria-hidden="true" />
      </header>

      <section className="admin-overview__section" aria-labelledby="admin-activity-title">
        <h2 id="admin-activity-title">Platform at a glance</h2>
        <dl className="admin-overview__metrics">
          {metrics.map(metric => <div key={metric.label}>
            <dt>{metric.label}</dt><dd>{numbers.format(metric.value)}</dd>
          </div>)}
        </dl>
      </section>

      <section className="admin-overview__section" aria-labelledby="admin-tools-title">
        <h2 id="admin-tools-title">Administration tools</h2>
        <ul className="admin-overview__tools">
          {workspaces.map(({ label, href, note, icon: Icon }) => <li key={href}>
            <Link href={href} prefetch={false}>
              <span className="admin-overview__tool-icon"><Icon aria-hidden="true" size={20} strokeWidth={1.6} /></span>
              <span><strong>{label}</strong><small>{note}</small></span>
              <ArrowRight aria-hidden="true" size={17} />
            </Link>
          </li>)}
        </ul>
      </section>
    </main>
  );
}
