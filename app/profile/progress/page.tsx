import { Suspense } from "react";
import { WebScreenSkeleton } from "@/components/ui/WebScreenSkeleton";
import Link from "next/link";
import { HskReadiness } from "@/components/profile/HskReadiness";
import { LearningProgressSummary } from "@/components/profile/LearningProgressSummary";
import { HistoryFilterSelect } from "@/components/profile/HistoryFilterSelect";
import { LaoshiMessage } from "@/components/mascot/LaoshiMessage";
import { ArrowLeft, ArrowUpRight, BookOpen, Check, Clock3 } from "lucide-react";
import { EXAM_HISTORY_PAGE_SIZE, examHistoryWhere, parseExamHistoryQuery } from "@/lib/exam-history";
import styles from "./progress.module.css";
import { redirect } from "next/navigation";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

export default async function ProfileProgressPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const userId = await syncCurrentClerkUser();
  if (!userId) redirect("/sign-in?redirect_url=/profile/progress");

  const now = new Date();
  const filter = parseExamHistoryQuery(await searchParams);
  const totals = readAttemptSummary(userId, now);

  return (
    <main className={styles.page}>
      <div className={styles.content}>
        <Link className={styles.back} href="/profile" prefetch={false}>
          <ArrowLeft size={15} aria-hidden="true" /> Back to Profile
        </Link>

        <header className={styles.header}>
          <div>
            <p className={styles.eyebrow}>YOUR LEARNING JOURNEY / 学习足迹</p>
            <h1>Your <em>Progress</em></h1>
            <p className={styles.intro}>Follow your course lessons, strengthen vocabulary, and review quiz and exam results.</p>
          </div>
          <Link className={styles.browse} href="/hsk-exams" prefetch={false}>
            Explore HSK exams <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </header>

        <Suspense fallback={<WebScreenSkeleton variant="dashboard" label="Loading your learning progress" />}>
          <LearningProgressSummary userId={userId} />
        </Suspense>
        <HskReadiness userId={userId} selectedLevel={filter.level} />

        <Suspense fallback={<WebScreenSkeleton variant="summary" label="Loading exam totals" className="mb-10" />}>
          <AttemptSummary totals={totals} />
        </Suspense>

        <section aria-labelledby="exam-history-heading">
          <div className={styles.listHeading}>
            <h2 id="exam-history-heading" className={styles.historyTitle}>Your quiz &amp; exam history</h2>
            <span>RECENTLY UPDATED</span>
          </div>
          <form className={styles.filters} action="/profile/progress">
            <HistoryFilterSelect
              key={`status-${filter.status}`}
              label="Status" name="status" defaultValue={filter.status}
              options={[
                { value: "all", label: "All attempts" },
                { value: "completed", label: "Completed" },
                { value: "active", label: "In progress" },
                { value: "expired", label: "To finalize" },
              ]}
            />
            <HistoryFilterSelect
              key={`level-${filter.level}`}
              label="HSK level" name="level" defaultValue={filter.level?.toString() ?? "all"}
              options={[
                { value: "all", label: "All levels" },
                ...[1, 2, 3, 4, 5, 6].map(level => ({ value: String(level), label: `HSK ${level}` })),
              ]}
            />
            <button type="submit" className={styles.filterButton}>Apply filters</button>
            {(filter.status !== "all" || filter.level !== null) && (
              <Link href="/profile/progress#exam-history-heading" prefetch={false} className={styles.reset}>Clear filters</Link>
            )}
          </form>
          <Suspense
            key={`${filter.status}:${filter.level}:${filter.page}`}
            fallback={<WebScreenSkeleton variant="list" label="Loading exam history" className="mt-6" />}
          >
            <ExamHistory userId={userId} filter={filter} now={now} totals={totals} />
          </Suspense>
        </section>
      </div>
    </main>
  );
}

async function readAttemptSummary(userId: string, now: Date) {
  const [completed, active, expired] = await Promise.all([
    prismadb.examAttempt.count({ where: examHistoryWhere(userId, "completed", null, now) }),
    prismadb.examAttempt.count({ where: examHistoryWhere(userId, "active", null, now) }),
    prismadb.examAttempt.count({ where: examHistoryWhere(userId, "expired", null, now) }),
  ]);
  return { completed, active, expired };
}

type AttemptTotals = ReturnType<typeof readAttemptSummary>;

async function AttemptSummary({ totals }: { totals: AttemptTotals }) {
  const summary = await totals;
  return (
    <section className={styles.summary} aria-label="Quiz and exam attempt summary">
      {[
        { label: "Completed", value: summary.completed, icon: Check },
        { label: "In progress", value: summary.active, icon: BookOpen },
        { label: "To finalize", value: summary.expired, icon: Clock3 },
      ].map(({ label, value, icon: Icon }) => (
        <div key={label} className={styles.stat}>
          <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
          <span className={styles.statValue}>{String(value).padStart(2, "0")}</span>
          <span className={styles.statLabel}>{label}</span>
        </div>
      ))}
    </section>
  );
}

async function ExamHistory({ userId, filter, now, totals }: {
  userId: string;
  filter: ReturnType<typeof parseExamHistoryQuery>;
  now: Date;
  totals: AttemptTotals;
}) {
  const where = examHistoryWhere(userId, filter.status, filter.level, now);
  const matchingCount = await prismadb.examAttempt.count({ where });
  const totalPages = Math.max(1, Math.ceil(matchingCount / EXAM_HISTORY_PAGE_SIZE));
  const page = Math.min(filter.page, totalPages);
  const attempts = await prismadb.examAttempt.findMany({
    where,
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * EXAM_HISTORY_PAGE_SIZE,
    take: EXAM_HISTORY_PAGE_SIZE,
    select: {
      id: true, status: true, score: true, correctCount: true, expiresAt: true,
      exam: { select: { title: true, slug: true, hskLevel: true } },
    },
  });
  const pageHref = (target: number) => `/profile/progress?${new URLSearchParams({
    status: filter.status, level: filter.level?.toString() ?? "all", page: String(target),
  })}#exam-history-heading`;

  // A populated page can be shown without waiting for the aggregate counts.
  const noAttempts = attempts.length === 0 && Object.values(await totals).every(count => count === 0);
  return (
    <>
      <p className={styles.resultCount} role="status">
        {matchingCount === 0 ? "No matching attempts" : `Showing ${(page - 1) * EXAM_HISTORY_PAGE_SIZE + 1}–${Math.min(page * EXAM_HISTORY_PAGE_SIZE, matchingCount)} of ${matchingCount} attempts`}
      </p>
      {attempts.length === 0 ? (
        <LaoshiMessage>
          <p>{noAttempts ? "Start a quiz or exam and you’ll see your attempt here." : "No attempts match these filters. Try another status or HSK level."}</p>
          <Link className={`${styles.action} mt-3`} href={noAttempts ? "/hsk-exams" : "/profile/progress#exam-history-heading"} prefetch={false}>
            {noAttempts ? "Browse HSK Exams" : "Clear filters"} <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </LaoshiMessage>
      ) : (
        <ul className={styles.list}>
          {attempts.map((attempt) => {
            const completed = attempt.status !== "IN_PROGRESS";
            const expired = !completed && attempt.expiresAt <= now;
            const status = completed ? "completed" : expired ? "expired" : "active";
            return (
              <li className={styles.card} key={attempt.id}>
                <div className={styles.level} aria-label={attempt.exam.hskLevel ? `HSK level ${attempt.exam.hskLevel}` : "Exam"}>
                  <span>{attempt.exam.hskLevel ? "HSK" : "EXAM"}</span>
                  <strong>{attempt.exam.hskLevel ?? "—"}</strong>
                </div>
                <div className={styles.details}>
                  <span className={`${styles.status} ${styles[status]}`}>
                    <span aria-hidden="true" />
                    {completed ? "Completed" : expired ? "Time ended" : "In progress"}
                  </span>
                  <h3>{attempt.exam.title}</h3>
                  <p>{completed
                    ? `Score: ${Number(attempt.score)}% · ${attempt.correctCount} correct`
                    : expired ? "Ready to finalize your results"
                    : `Deadline: ${attempt.expiresAt.toISOString().slice(0, 16).replace("T", " ")} UTC`}</p>
                </div>
                <Link
                  className={styles.action}
                  href={attempt.status === "IN_PROGRESS" ? `/exam/${attempt.exam.slug}/attempt` : `/results/${attempt.id}`}
                  aria-label={`${completed ? "View results for" : expired ? "Finalize results for" : "Resume"} ${attempt.exam.title}`}
                  prefetch={false}
                >
                  {completed ? "View Results" : expired ? "Finalize Results" : "Resume"}
                  <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {totalPages > 1 && (
        <nav className={styles.pagination} aria-label="Exam history pages">
          {page > 1 ? <Link href={pageHref(page - 1)} prefetch={false}>← Previous</Link> : <span aria-disabled="true">← Previous</span>}
          <span aria-current="page">Page {page} of {totalPages}</span>
          {page < totalPages ? <Link href={pageHref(page + 1)} prefetch={false}>Next →</Link> : <span aria-disabled="true">Next →</span>}
        </nav>
      )}
    </>
  );
}
