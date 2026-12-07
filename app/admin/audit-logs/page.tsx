import { parsePage } from "@/lib/pagination";
import { PaginationLinks } from "@/components/ui/PaginationLinks";
import { requireAdmin } from "@/lib/admin-auth";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

export default async function AdminAuditLogsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = parsePage((await searchParams).page);
  await requireAdmin();
  const rows = await prismadb.auditLog.findMany({
    take: 51,
    skip: (page - 1) * 50,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  const hasNext = rows.length > 50;
  const logs = rows.slice(0, 50);

  return (
    <main className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
      <h1 className="text-3xl font-black text-ink">Audit Logs</h1>
      <div className="mt-6 space-y-3">
        {logs.map((log) => (
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm" key={log.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black uppercase text-vermilion-600">
                {log.source} · {log.action} · {log.outcome}
              </span>
              <span className="text-xs text-zinc-500">{log.createdAt.toISOString()}</span>
            </div>
            {log.actorEmail || log.actorId ? (
              <p className="mt-1 text-xs text-zinc-600">By {log.actorEmail ?? log.actorId}</p>
            ) : null}
            {log.summary ? <p className="mt-1 text-sm text-ink">{log.summary}</p> : null}
          </div>
        ))}
      </div>
      <PaginationLinks page={page} hasNext={hasNext} href="/admin/audit-logs" />
    </main>
  );
}
