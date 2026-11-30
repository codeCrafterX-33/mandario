import "server-only";

import { headers } from "next/headers";
import type { Prisma } from "@/generated/prisma/client";
import { AuditOutcome, AuditSource } from "@/generated/prisma/enums";
import { prismadb } from "@/lib/prismadb";

export { AuditOutcome, AuditSource };

const sensitiveKeyPattern =
  /authorization|cookie|password|secret|signature|token|api.?key|card|cvc/i;
const MAX_STRING_LENGTH = 500;
const MAX_ARRAY_LENGTH = 20;
const MAX_DEPTH = 4;

type AuditActor = {
  id?: string | null;
  email?: string | null;
};

type AuditRequestContext = {
  ipAddress?: string | null;
  userAgent?: string | null;
};

type WriteAuditLogInput = {
  action: string;
  actor?: AuditActor;
  metadata?: Record<string, unknown>;
  outcome: AuditOutcome;
  requestContext?: AuditRequestContext;
  resourceId?: string | null;
  resourceType: string;
  source: AuditSource;
  summary?: string | null;
};

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) return "[TRUNCATED]";
  if (value === null || typeof value === "boolean" || typeof value === "number") {
    return value;
  }
  if (typeof value === "string") {
    return value.length > MAX_STRING_LENGTH
      ? `${value.slice(0, MAX_STRING_LENGTH)}…`
      : value;
  }
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) {
    return value
      .slice(0, MAX_ARRAY_LENGTH)
      .map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [
        key,
        sensitiveKeyPattern.test(key)
          ? "[REDACTED]"
          : sanitizeValue(item, depth + 1),
      ]),
    );
  }
  return String(value);
}

function trimOrNull(value: string | null | undefined, maximum: number) {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, maximum) : null;
}

export function getAuditRequestContext(request: Request): AuditRequestContext {
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return {
    ipAddress:
      forwardedFor ??
      request.headers.get("cf-connecting-ip") ??
      request.headers.get("x-real-ip"),
    userAgent: request.headers.get("user-agent"),
  };
}

async function getServerActionRequestContext(): Promise<AuditRequestContext> {
  const requestHeaders = await headers();
  const forwardedFor = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();
  return {
    ipAddress:
      forwardedFor ??
      requestHeaders.get("cf-connecting-ip") ??
      requestHeaders.get("x-real-ip"),
    userAgent: requestHeaders.get("user-agent"),
  };
}

export async function writeAuditLog(input: WriteAuditLogInput, transaction?: Prisma.TransactionClient) {
  try {
    const requestContext =
      input.requestContext ?? (input.source === AuditSource.ADMIN
        ? await getServerActionRequestContext()
        : {});
    const metadata = input.metadata
      ? (sanitizeValue(input.metadata) as Prisma.InputJsonValue)
      : undefined;

    await (transaction ?? prismadb).auditLog.create({
      data: {
        action: input.action.slice(0, 120),
        actorEmail: trimOrNull(input.actor?.email, 320),
        actorId: trimOrNull(input.actor?.id, 128),
        ipAddress: trimOrNull(requestContext.ipAddress, 128),
        metadata,
        outcome: input.outcome,
        resourceId: trimOrNull(input.resourceId, 191),
        resourceType: input.resourceType.slice(0, 120),
        source: input.source,
        summary: trimOrNull(input.summary, 1000),
        userAgent: trimOrNull(requestContext.userAgent, 1000),
      },
    });
  } catch (error) {
    if (transaction) throw error;
    console.error("Audit log write failed", {
      action: input.action,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}
