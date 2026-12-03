import type { Prisma } from "@/generated/prisma/client";

export const EXAM_HISTORY_PAGE_SIZE = 10;
const statuses = ["all", "completed", "active", "expired"] as const;
export type ExamHistoryStatus = typeof statuses[number];

export function parseExamHistoryQuery(query: Record<string, string | string[] | undefined>) {
  const status: ExamHistoryStatus = statuses.includes(query.status as ExamHistoryStatus)
    ? query.status as ExamHistoryStatus : "all";
  const level = typeof query.level === "string" && /^[1-6]$/.test(query.level) ? Number(query.level) : null;
  const requested = typeof query.page === "string" && /^\d+$/.test(query.page) ? Number(query.page) : 1;
  const page = Number.isSafeInteger(requested) && requested > 0 ? requested : 1;
  return { status, level, page };
}

export function examHistoryWhere(
  userId: string,
  status: ExamHistoryStatus,
  level: number | null,
  now: Date,
): Prisma.ExamAttemptWhereInput {
  const statusWhere: Prisma.ExamAttemptWhereInput = status === "completed"
    ? { status: { not: "IN_PROGRESS" } }
    : status === "active" ? { status: "IN_PROGRESS", expiresAt: { gt: now } }
    : status === "expired" ? { status: "IN_PROGRESS", expiresAt: { lte: now } }
    : {};
  return { userId, ...statusWhere, ...(level === null ? {} : { exam: { hskLevel: level } }) };
}
