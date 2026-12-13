import AsyncStorage from "@react-native-async-storage/async-storage";

import type { AttemptDraft, LocalAttemptBackup } from "./attemptSync";

const keyFor = (attemptId: string) => `mandario:attempt:${attemptId}`;

// Do not let a slow write overtake an acknowledgement or a newer edit.
// A reopened screen must also see all edits from the previous one.
let pending = Promise.resolve();

export function storeLocalAttemptBackup(attemptId: string, backup: AttemptDraft | null) {
  const operation = pending.then(() => backup
    ? AsyncStorage.setItem(keyFor(attemptId), JSON.stringify(backup))
    : AsyncStorage.removeItem(keyFor(attemptId)));
  pending = operation.catch(() => {});
  return operation;
}

export async function readLocalAttemptBackup(
  attemptId: string,
): Promise<LocalAttemptBackup | null> {
  await pending;
  const raw = await AsyncStorage.getItem(keyFor(attemptId));
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    if (value?.attemptId !== attemptId || !Number.isInteger(value.currentQuestionIndex) ||
        !Array.isArray(value.reviewQuestionIds) || !value.selectedAnswers ||
        typeof value.selectedAnswers !== "object" || Array.isArray(value.selectedAnswers)) return null;
    if (value.baseSheet && (!Array.isArray(value.baseSheet.reviewQuestionIds) ||
        !value.baseSheet.selectedAnswers || typeof value.baseSheet.selectedAnswers !== "object" ||
        Array.isArray(value.baseSheet.selectedAnswers))) delete value.baseSheet;
    return value as LocalAttemptBackup;
  } catch {
    return null;
  }
}
