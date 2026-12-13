import { isAttemptAnswer, type DatabaseAttemptState, type AttemptAnswer, type ExamSheet } from "@/lib/exam-attempt";

export type LocalAttemptState = {
  version: 2;
  attemptId: string;
  expiresAt: string;
  baseRevision: number;
  currentQuestionIndex: number;
  selectedAnswers: Record<number, AttemptAnswer>;
  reviewQuestionIds: number[];
};

export function createLocalAttemptState(
  input: Omit<LocalAttemptState, "version">,
): LocalAttemptState {
  return { version: 2, ...input };
}

export function parseLocalAttemptState(raw: string | null): LocalAttemptState | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    if (
      !value ||
      value.version !== 2 ||
      typeof value.attemptId !== "string" ||
      typeof value.expiresAt !== "string" ||
      !Number.isFinite(Date.parse(value.expiresAt)) ||
      !Number.isInteger(value.baseRevision) ||
      value.baseRevision < 0 ||
      !Number.isInteger(value.currentQuestionIndex) ||
      value.currentQuestionIndex < 0 ||
      !Array.isArray(value.reviewQuestionIds) ||
      !value.reviewQuestionIds.every(
        (id: unknown) => typeof id === "number" && Number.isInteger(id) && id > 0,
      ) ||
      !value.selectedAnswers ||
      typeof value.selectedAnswers !== "object" ||
      Array.isArray(value.selectedAnswers) ||
      !Object.entries(value.selectedAnswers).every(
        ([id, answer]) =>
          Number.isInteger(Number(id)) &&
          Number(id) > 0 &&
          isAttemptAnswer(answer),
      )
    ) {
      return null;
    }
    return value;
  } catch {
    return null;
  }
}

export function getProgressSnapshot(
  state: Pick<
    LocalAttemptState,
    "currentQuestionIndex" | "reviewQuestionIds" | "selectedAnswers"
  >,
) {
  return JSON.stringify({
    currentQuestionIndex: state.currentQuestionIndex,
    reviewQuestionIds: [...state.reviewQuestionIds].sort((a, b) => a - b),
    selectedAnswers: state.selectedAnswers,
  });
}

export function getAttemptRecovery(
  initial: DatabaseAttemptState,
  raw: string | null,
  now = Date.now(),
) {
  const backup = parseLocalAttemptState(raw);
  if (
    !backup ||
    backup.attemptId !== initial.id ||
    Date.parse(backup.expiresAt) < Date.parse(initial.expiresAt) ||
    initial.status !== "IN_PROGRESS" ||
    Date.parse(initial.expiresAt) <= now ||
    getProgressSnapshot(backup) === getProgressSnapshot(initial)
  ) {
    return { backup: null, conflict: false };
  }

  return { backup, conflict: backup.expiresAt !== initial.expiresAt || backup.baseRevision !== initial.progressRevision };
}

/** Keep the saved version of every answer unless the learner explicitly opts
 * into the device's version. Existing answers are never removed wholesale. */
export function reconcileExamAnswers(saved: ExamSheet, local: ExamSheet, selectedIds: readonly number[]): ExamSheet {
  const selectedAnswers = { ...saved.selectedAnswers };
  for (const id of selectedIds) {
    const answer = local.selectedAnswers[id];
    if (answer !== undefined) selectedAnswers[id] = answer;
  }
  return {
    currentQuestionIndex: local.currentQuestionIndex, selectedAnswers,
    reviewQuestionIds: [...new Set([...saved.reviewQuestionIds, ...local.reviewQuestionIds])].sort((a,b) => a-b),
  };
}
