import type { ListeningAssistance, ListeningCoverage, ListeningSpeaking } from "@/api/types";

export type ListeningDraft = {
  id: string;
  answers: number[];
  time: number;
  measured: boolean;
  coverage: ListeningCoverage;
  assistance: ListeningAssistance;
  speaking?: ListeningSpeaking;
};

const attemptId = /^[a-f0-9-]{36}$/i;

function validMeasurement(draft: ListeningDraft, questionCount: number) {
  const { coverage, assistance } = draft;
  return typeof draft.measured === "boolean" && coverage && assistance &&
    [coverage.playedRatio, coverage.normalRatio].every((ratio) => Number.isFinite(ratio) && ratio >= 0 && ratio <= 1) &&
    coverage.normalRatio <= coverage.playedRatio + 0.001 &&
    [coverage.skippedAudio, coverage.repeated, coverage.assistedBeforeCheck, coverage.checkStarted, assistance.slowModeUsed]
      .every((flag) => typeof flag === "boolean") &&
    (!draft.measured || draft.answers.length === 0 || coverage.checkStarted) &&
    Number.isInteger(assistance.maxTranscriptLayer) && assistance.maxTranscriptLayer >= 0 && assistance.maxTranscriptLayer <= 3 &&
    Array.isArray(assistance.replayEvents) && assistance.replayEvents.length <= 500 &&
    assistance.replayEvents.every((id) => typeof id === "string" && attemptId.test(id)) &&
    Array.isArray(assistance.correctedQuestions) && assistance.correctedQuestions.length <= questionCount &&
    assistance.correctedQuestions.every((index) => Number.isInteger(index) && index >= 0 && index < questionCount);
}

export function chooseListeningDraft(
  local: ListeningDraft | null,
  remote: { id: string; answers: number[]; updatedAt?: string } | null,
  optionCounts: number[],
  speakers: Array<string | undefined> = [],
) {
  if (!local || typeof local.id !== "string" || !attemptId.test(local.id) ||
      !Number.isFinite(local.time) || !Array.isArray(local.answers) ||
      local.answers.length > optionCounts.length ||
      !local.answers.every((answer, index) => Number.isInteger(answer) && answer >= 0 && answer < optionCounts[index]) ||
      !validMeasurement(local, optionCounts.length)) return null;
  if (local.speaking !== undefined) {
    const speaking = local.speaking;
    const roles = new Set(speakers.filter(Boolean));
    if (!speaking || ![speaking.shadowedLines, speaking.recordedLines, speaking.peekedLines].every(
      (indices) => Array.isArray(indices) && indices.length <= speakers.length &&
        indices.every((index) => Number.isInteger(index) && index >= 0 && index < speakers.length),
    ) || !Array.isArray(speaking.completedRoles) || speaking.completedRoles.length > roles.size ||
        speaking.completedRoles.some((role) => !roles.has(role))) return null;
  }
  if (!remote) return local;
  if (local.id === remote.id) {
    return remote.answers.length <= local.answers.length &&
      remote.answers.every((answer, index) => answer === local.answers[index]) ? local : null;
  }
  return local.time > (Date.parse(remote.updatedAt ?? "") || 0) ? local : null;
}
