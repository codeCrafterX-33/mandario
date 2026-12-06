/** Browser observations describe participation, never verified attention or pronunciation. */
export type ListeningMeta = {
  playedRatio: number; normalRatio: number; skippedAudio: boolean;
  repeated: boolean; assistedBeforeCheck: boolean; checkStarted: boolean;
};
export type AssistanceMeta = {
  slowModeUsed: boolean; maxTranscriptLayer: number; replayEvents: string[];
  correctedQuestions: number[];
};
export type SpeakingMeta = {
  shadowedLines: number[]; recordedLines: number[]; completedRoles: string[]; peekedLines: number[];
};
export const emptyListening = (): ListeningMeta => ({ playedRatio: 0, normalRatio: 0, skippedAudio: false, repeated: false, assistedBeforeCheck: false, checkStarted: false });
export const emptyAssistance = (): AssistanceMeta => ({ slowModeUsed: false, maxTranscriptLayer: 0, replayEvents: [], correctedQuestions: [] });
export const emptySpeaking = (): SpeakingMeta => ({ shadowedLines: [], recordedLines: [], completedRoles: [], peekedLines: [] });
export type PlayedRange = [number, number];
export function mergePlayedRanges(ranges: PlayedRange[], addition: PlayedRange, duration: number): PlayedRange[] {
  if (!Number.isFinite(duration) || duration <= 0 || addition.some(n => !Number.isFinite(n))) return ranges;
  const start = Math.max(0, addition[0]), end = Math.min(duration, addition[1]);
  if (end <= start) return ranges;
  const merged: PlayedRange[] = [];
  for (const r of [...ranges, [start, end] as PlayedRange].sort((a, b) => a[0] - b[0])) {
    const previous = merged.at(-1);
    if (previous && r[0] <= previous[1]) previous[1] = Math.max(previous[1], r[1]);
    else merged.push([...r]);
  }
  return merged;
}
export function playedRatio(ranges: PlayedRange[], duration: number) {
  return duration > 0 && Number.isFinite(duration) ? Math.min(1, ranges.reduce((sum, [a, b]) => sum + b - a, 0) / duration) : 0;
}
export function qualifiesIndependent(meta: ListeningMeta) {
  return meta.checkStarted && meta.normalRatio >= .8 && !meta.skippedAudio && !meta.repeated && !meta.assistedBeforeCheck;
}
export const union = <T,>(a: T[], b: T[]): T[] => [...new Set([...a, ...b])];
