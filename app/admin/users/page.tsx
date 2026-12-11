import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Search, UsersRound } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { requireAdmin } from "@/lib/admin-auth";
import { activeLearningMembershipWhere } from "@/lib/learning-access-policy";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";
export const metadata = { title: "Users | Admin", robots: { index: false, follow: false } };

const pageSize = 20;
const accessStates = ["all", "active", "individual", "without-access"];

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; status?: string }>;
}) {
  await requireAdmin();
  const query = await searchParams;
  const search = typeof query.q === "string" ? query.q.trim().slice(0, 160) : "";
  const status = accessStates.includes(query.status ?? "") ? query.status! : "all";
  const requestedPage = Number(query.page);
  const now = new Date();
  const activeMembership = activeLearningMembershipWhere(now);
  const accessFilter: Prisma.UserWhereInput = {
    all: {},
    active: { memberships: { some: activeMembership } },
    individual: { examGrants: { some: {} } },
    "without-access": { memberships: { none: activeMembership }, examGrants: { none: {} } },
  }[status] ?? {};
  const where: Prisma.UserWhereInput = {
    deletedAt: null,
    AND: [
      accessFilter,
      ...search.split(/\s+/).filter(Boolean).slice(0, 6).map((term): Prisma.UserWhereInput => ({
        OR: [
          { email: { contains: term, mode: "insensitive" } },
          { firstName: { contains: term, mode: "insensitive" } },
          { lastName: { contains: term, mode: "insensitive" } },
          { id: term },
        ],
      })),
    ],
  };

  const matchingUsers = await prismadb.user.count({ where });
  const totalPages = Math.max(1, Math.ceil(matchingUsers / pageSize));
  const page = Math.min(Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1, totalPages);
  const users = await prismadb.user.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * pageSize,
    take: pageSize,
    select: {
      id: true, email: true, firstName: true, lastName: true, imageUrl: true,
      memberships: {
        where: activeMembership,
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { endsAt: true },
      },
      attempts: { orderBy: { updatedAt: "desc" }, take: 1, select: { updatedAt: true } },
      vocabularyProgress: { orderBy: { updatedAt: "desc" }, take: 1, select: { updatedAt: true } },
      _count: { select: { attempts: true, examGrants: true } },
    },
  });
  const grantedOnPage = users.filter((user) => user.memberships.length || user._count.examGrants).length;
  const pageHref = (number: number) => `?${new URLSearchParams({ q: search, status, page: String(number) })}`;
  const focusClass = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-vermilion-500";

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-5 py-12 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-zinc-200 pb-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-vermilion-600">Learner operations</p>
          <h1 className="mt-3 text-4xl font-black tracking-tight text-ink">Users</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-600">Review learner activity and manage manual grant records. All active signed-in learners can use the library and exams. These records do not change current learner access.</p>
        </div>
        <dl className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-zinc-200 bg-white px-5 py-4">
            <dd className="text-2xl font-black text-ink">{matchingUsers}</dd>
            <dt className="mt-1 text-xs font-semibold text-zinc-500">Matching users</dt>
          </div>
          <div className="rounded-2xl border border-jade-200 bg-jade-50 px-5 py-4">
            <dd className="text-2xl font-black text-jade-800">{grantedOnPage}</dd>
            <dt className="mt-1 text-xs font-semibold text-jade-800">With grants on this page</dt>
          </div>
        </dl>
      </header>

      <form className="grid items-end gap-3 rounded-3xl border border-zinc-200 bg-white p-5 sm:grid-cols-[minmax(0,1fr)_14rem_auto]">
        <label className="grid gap-2 text-xs font-bold text-zinc-600">
          Search users
          <span className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3 text-zinc-400" size={18} />
            <input className={`min-h-11 w-full rounded-xl border border-zinc-300 bg-white py-2 pl-10 pr-3 text-sm font-normal text-ink ${focusClass}`}
              defaultValue={search} name="q" placeholder="Name, email, or Clerk ID" />
          </span>
        </label>
        <label className="grid gap-2 text-xs font-bold text-zinc-600">
          Filter by access grants
          <select className={`min-h-11 rounded-xl border border-zinc-300 bg-white px-3 text-sm text-ink ${focusClass}`} defaultValue={status} name="status">
            <option value="all">All grant states</option>
            <option value="active">Active manual library grant</option>
            <option value="individual">Individual exam grants</option>
            <option value="without-access">No active manual grants</option>
          </select>
        </label>
        <button className={`min-h-11 rounded-full bg-ink px-6 py-2 text-sm font-bold text-white hover:bg-vermilion-600 ${focusClass}`} type="submit">Apply</button>
      </form>

      <section aria-label="Learners" className="overflow-hidden rounded-3xl border border-zinc-200 bg-white">
        {users.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <UsersRound aria-hidden="true" className="mx-auto text-zinc-400" size={32} />
            <h2 className="mt-4 font-bold text-ink">No matching learners</h2>
            <p className="mt-2 text-sm text-zinc-500">Try another name or grant filter.</p>
            <Link className={`mt-5 inline-block text-sm font-bold text-vermilion-600 ${focusClass}`} href="/admin/users" prefetch={false}>Clear filters</Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <caption className="sr-only">Learner accounts, manual grants, practice activity, and management links</caption>
              <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
                <tr>
                  {["Learner", "Access grants", "Attempts", "Last practice", "Action"].map((label) => (
                    <th className="px-6 py-4 font-bold" key={label} scope="col">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {users.map((user) => {
                  const name = [user.firstName, user.lastName].filter(Boolean).join(" ") || "Unnamed learner";
                  const latestPractice = Math.max(user.attempts[0]?.updatedAt.getTime() ?? 0, user.vocabularyProgress[0]?.updatedAt.getTime() ?? 0);
                  const membership = user.memberships[0];
                  const grantCount = user._count.examGrants;
                  return (
                    <tr className="hover:bg-paper/60" key={user.id}>
                      <th className="px-6 py-5 font-normal" scope="row">
                        <div className="flex items-center gap-3">
                          {user.imageUrl ? (
                            <Image unoptimized loading="eager" alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" height={40} src={user.imageUrl} width={40} />
                          ) : (
                            <span aria-hidden="true" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-vermilion-50 font-bold text-vermilion-700">{name.charAt(0).toUpperCase()}</span>
                          )}
                          <div>
                            <p className="font-bold text-ink">{name}</p>
                            <p className="mt-1 break-all text-xs text-zinc-500">{user.email ?? user.id}</p>
                          </div>
                        </div>
                      </th>
                      <td className="px-6 py-5">
                        <div className="flex flex-wrap gap-2">
                          {membership && <span className="rounded-full bg-jade-50 px-3 py-1 text-xs font-bold text-jade-800">Manual library grant</span>}
                          {grantCount > 0 && <span className="rounded-full bg-vermilion-50 px-3 py-1 text-xs font-bold text-vermilion-700">{grantCount} exam grant{grantCount === 1 ? "" : "s"}</span>}
                          {!membership && !grantCount && <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-600">No active manual grants</span>}
                        </div>
                        {membership && <p className="mt-2 text-xs text-zinc-500">{membership.endsAt ? `Until ${membership.endsAt.toISOString().slice(0, 10)} UTC` : "No expiry"}</p>}
                      </td>
                      <td className="px-6 py-5 font-bold text-ink">{user._count.attempts}</td>
                      <td className="px-6 py-5 text-zinc-500">
                        {latestPractice ? <time dateTime={new Date(latestPractice).toISOString()}>{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "Asia/Shanghai" }).format(latestPractice)}</time> : "No practice yet"}
                      </td>
                      <td className="px-6 py-5">
                        <Link aria-label={`Manage ${name} (${user.email ?? user.id})`}
                          className={`inline-flex items-center gap-2 rounded-full border border-zinc-300 px-4 py-2 text-xs font-bold text-ink hover:border-vermilion-500 hover:text-vermilion-600 ${focusClass}`}
                          href={`/admin/users/${encodeURIComponent(user.id)}`} prefetch={false}>Manage<ArrowUpRight aria-hidden="true" size={14} /></Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <p className="text-xs leading-5 text-zinc-500">Access grants reflect administrator approvals. Free exams are available to signed-in learners, and administrators have access through their Clerk role.</p>
      <nav aria-label="Learner pages" className="flex flex-wrap items-center justify-between gap-4 text-sm font-bold">
        <p className="text-zinc-500">Page {page} of {totalPages}</p>
        <div className="flex gap-5 text-vermilion-600">
          {page > 1 && <Link className={focusClass} href={pageHref(page - 1)} prefetch={false}>Previous</Link>}
          {page < totalPages && <Link className={focusClass} href={pageHref(page + 1)} prefetch={false}>Next</Link>}
        </div>
      </nav>
    </main>
  );
}
