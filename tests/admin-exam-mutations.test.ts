import assert from "node:assert/strict";
import test from "node:test";
import { Prisma } from "../generated/prisma/client";
import {
  isSerializationConflictError,
  parseNonNegativePrice,
  runSerializedExamQuestionMutation,
  type ExamQuestionTxClient,
  type SerializableTransactionRunner,
} from "../lib/admin-exam-mutations";

test("parseNonNegativePrice rejects sub-cent decimals that would round to zero", () => {
  assert.throws(() => parseNonNegativePrice("0.001"), /Invalid price/);
  assert.throws(() => parseNonNegativePrice("0.004"), /Invalid price/);
  assert.throws(() => parseNonNegativePrice("1.999"), /Invalid price/);
  assert.throws(() => parseNonNegativePrice("-5"), /Invalid price/);
  assert.throws(() => parseNonNegativePrice("1e-5"), /Invalid price/);
  assert.throws(() => parseNonNegativePrice("100000.01"), /Invalid price/);

  assert.equal(parseNonNegativePrice(""), 0);
  assert.equal(parseNonNegativePrice("0"), 0);
  assert.equal(parseNonNegativePrice("0.00"), 0);
  assert.equal(parseNonNegativePrice("19.99"), 19.99);
  assert.equal(parseNonNegativePrice("100"), 100);
});

test("isSerializationConflictError detects Prisma P2010 with nested PostgreSQL 40001/40P01", () => {
  const pgSerializationError = Object.assign(new Error("Raw query failed"), {
    code: "P2010",
    meta: {
      driverAdapterError: {
        cause: {
          originalCode: "40001",
        },
      },
    },
  });
  const pgDeadlockError = Object.assign(new Error("Deadlock"), {
    code: "P2010",
    meta: {
      driverAdapterError: {
        cause: {
          originalCode: "40P01",
        },
      },
    },
  });
  const nonRetryableConstraintError = Object.assign(new Error("Unique violation"), {
    code: "P2010",
    meta: {
      driverAdapterError: {
        cause: {
          originalCode: "23505",
        },
      },
    },
  });

  assert.equal(isSerializationConflictError(pgSerializationError), true);
  assert.equal(isSerializationConflictError(pgDeadlockError), true);
  assert.equal(isSerializationConflictError({ code: "P2034" }), true);
  assert.equal(isSerializationConflictError(nonRetryableConstraintError), false);
});

test("runSerializedExamQuestionMutation retries Prisma P2010/40001 conflicts under concurrent edits", async () => {
  const questionsByExam = new Map<string, Set<string>>([["exam_1", new Set(["q_seed"])]]);
  const questionCountByExam = new Map<string, number>([["exam_1", 1]]);
  let examLock: Promise<void> = Promise.resolve();
  let injectedAdapterConflictOnce = false;
  let observedIsolationLevel: Prisma.TransactionIsolationLevel | null = null;

  type TestTx = ExamQuestionTxClient & {
    addQuestion(id: string): Promise<void>;
    removeQuestion(id: string): Promise<void>;
  };

  const runTransaction: SerializableTransactionRunner<TestTx> = async (fn, options) => {
    observedIsolationLevel = options.isolationLevel;

    let releaseLock!: () => void;
    const prevLock = examLock;
    examLock = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });
    await prevLock;

    const snapshotQuestions = new Set(questionsByExam.get("exam_1"));
    const snapshotCount = questionCountByExam.get("exam_1") ?? 0;

    try {
      let locked = false;
      const tx: TestTx = {
        async lockExam(examId) {
          assert.equal(examId, "exam_1");
          locked = true;
        },
        async addQuestion(id) {
          assert.equal(locked, true, "exam must be locked before mutating questions");
          questionsByExam.get("exam_1")!.add(id);
        },
        async removeQuestion(id) {
          assert.equal(locked, true, "exam must be locked before mutating questions");
          questionsByExam.get("exam_1")!.delete(id);
        },
        async countQuestions(examId) {
          return questionsByExam.get(examId)!.size;
        },
        async updateExamQuestionCount(examId, questionCount) {
          if (!injectedAdapterConflictOnce) {
            injectedAdapterConflictOnce = true;
            const conflictError = Object.assign(new Error("Serialization failure"), {
              code: "P2010",
              meta: {
                driverAdapterError: {
                  cause: {
                    originalCode: "40001",
                  },
                },
              },
            });
            throw conflictError;
          }
          questionCountByExam.set(examId, questionCount);
        },
      };

      return await fn(tx);
    } catch (error) {
      questionsByExam.set("exam_1", snapshotQuestions);
      questionCountByExam.set("exam_1", snapshotCount);
      throw error;
    } finally {
      releaseLock();
    }
  };

  await Promise.all([
    runSerializedExamQuestionMutation(runTransaction, "exam_1", (tx) => tx.addQuestion("q_2")),
    runSerializedExamQuestionMutation(runTransaction, "exam_1", (tx) => tx.addQuestion("q_3")),
    runSerializedExamQuestionMutation(runTransaction, "exam_1", (tx) => tx.removeQuestion("q_seed")),
  ]);

  assert.equal(observedIsolationLevel, Prisma.TransactionIsolationLevel.Serializable);
  assert.equal(injectedAdapterConflictOnce, true);
  assert.equal(questionsByExam.get("exam_1")!.size, 2);
  assert.equal(questionCountByExam.get("exam_1"), 2);
});
