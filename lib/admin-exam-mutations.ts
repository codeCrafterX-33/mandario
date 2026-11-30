import { Prisma } from "@/generated/prisma/client";

const pricePattern = /^\d+(?:\.\d{1,2})?$/;

export function parseNonNegativePrice(
  raw: FormDataEntryValue | string | number | null | undefined,
): number {
  const text = raw === null || raw === undefined ? "" : String(raw).trim();
  if (!text) return 0;

  if (!pricePattern.test(text)) {
    throw new Error("Invalid price. Use a non-negative amount with up to 2 decimal places.");
  }

  const value = Number(text);
  if (!Number.isFinite(value) || value < 0 || value > 100_000) {
    throw new Error("Invalid price.");
  }

  return value;
}

const RETRYABLE_SQLSTATES = new Set(["40001", "40P01"]);

function extractErrorCodes(value: unknown, depth = 0, seen = new Set<unknown>()): string[] {
  if (depth > 6 || typeof value !== "object" || value === null || seen.has(value)) {
    return [];
  }
  seen.add(value);

  const record = value as Record<string, unknown>;
  const codes: string[] = [];

  for (const key of ["code", "originalCode", "sqlState"]) {
    if (typeof record[key] === "string") {
      codes.push(record[key]);
    }
  }

  for (const nestedKey of ["cause", "meta", "driverAdapterError", "error"]) {
    if (nestedKey in record) {
      codes.push(...extractErrorCodes(record[nestedKey], depth + 1, seen));
    }
  }

  return codes;
}

export function isSerializationConflictError(error: unknown): boolean {
  const codes = extractErrorCodes(error);
  if (codes.includes("P2034")) return true;
  return codes.some((code) => RETRYABLE_SQLSTATES.has(code));
}

export type ExamQuestionTxClient = {
  lockExam(examId: string): Promise<void>;
  countQuestions(examId: string): Promise<number>;
  updateExamQuestionCount(examId: string, questionCount: number): Promise<void>;
};

export type SerializableTransactionRunner<TTx extends ExamQuestionTxClient> = <T>(
  fn: (tx: TTx) => Promise<T>,
  options: { isolationLevel: Prisma.TransactionIsolationLevel },
) => Promise<T>;

export async function runSerializedExamQuestionMutation<
  TTx extends ExamQuestionTxClient,
  TResult,
>(
  runTransaction: SerializableTransactionRunner<TTx>,
  examId: string,
  mutate: (tx: TTx) => Promise<TResult>,
  maxRetries = 5,
): Promise<TResult> {
  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      return await runTransaction(
        async (tx) => {
          await tx.lockExam(examId);
          const result = await mutate(tx);
          const count = await tx.countQuestions(examId);
          await tx.updateExamQuestionCount(examId, count);
          return result;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (isSerializationConflictError(error) && attempt < maxRetries) {
        continue;
      }
      throw error;
    }
  }

  throw new Error("Could not complete exam update due to concurrent edits. Please retry.");
}
