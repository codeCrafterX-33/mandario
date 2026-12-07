import type { ListeningSubmission } from './listening-progress';
import type { PlayedRange } from './listening-measurement';
import type { ListeningEpisode } from './listening-curriculum';

export type ListeningRecovery = {
  baselineId: string | null;
  submission: ListeningSubmission;
  ranges: PlayedRange[];
  normalRanges: PlayedRange[];
  pending: boolean;
};

/** Session data is untrusted; stale content and conflicting first answers never replace account data. */
export function readListeningRecovery(raw: string | null, episode: ListeningEpisode, contentVersion: string,
  initial: { id: string; firstAnswers: number[] } | null): ListeningRecovery | null {
  try {
    if (!raw || raw.length > 100000) return null;
    const r = JSON.parse(raw) as ListeningRecovery;
    const s = r.submission;
    if (!s || s.episodeId !== episode.id || s.contentVersion !== contentVersion ||
        !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s.attemptId) ||
        typeof r.pending !== 'boolean' || !(r.baselineId === null || typeof r.baselineId === 'string')) return null;
    if (initial && s.attemptId !== initial.id && r.baselineId !== initial.id) return null;
    if (!Array.isArray(s.firstAnswers) || s.firstAnswers.length > episode.questions.length ||
        s.firstAnswers.some((a, i) => !Number.isInteger(a) || a < 0 || a >= episode.questions[i].options.length) ||
        s.nextQuestion !== s.firstAnswers.length) return null;
    if (initial?.id === s.attemptId && (initial.firstAnswers.length > s.firstAnswers.length ||
        initial.firstAnswers.some((a, i) => a !== s.firstAnswers[i]))) return null;
    const validRanges = (ranges: PlayedRange[]) => Array.isArray(ranges) && ranges.length <= 1000 && ranges.every(range =>
      Array.isArray(range) && range.length === 2 && range.every(n => Number.isFinite(n) && n >= 0) && range[0] < range[1]);
    if (!validRanges(r.ranges) || !validRanges(r.normalRanges)) return null;
    const m = s.listeningMeta;
    if (s.measurementVersion !== undefined && s.measurementVersion !== 1) return null;
    if (s.measurementVersion === 1 && (!m || !Number.isFinite(m.playedRatio) || m.playedRatio < 0 || m.playedRatio > 1 ||
        !Number.isFinite(m.normalRatio) || m.normalRatio < 0 || m.normalRatio > m.playedRatio ||
        ['skippedAudio', 'repeated', 'assistedBeforeCheck', 'checkStarted'].some(k => typeof m[k as keyof typeof m] !== 'boolean') ||
        (s.firstAnswers.length > 0 && !m.checkStarted))) return null;
    const indices = (items: number[], count: number) => Array.isArray(items) && items.length <= count && items.every(i => Number.isInteger(i) && i >= 0 && i < count);
    const a = s.assistanceMeta, p = s.speakingMeta;
    if (!a || typeof a.slowModeUsed !== 'boolean' || !Number.isInteger(a.maxTranscriptLayer) || a.maxTranscriptLayer < 0 || a.maxTranscriptLayer > 3 ||
        !Array.isArray(a.replayEvents) || a.replayEvents.length > 500 || a.replayEvents.some(id => typeof id !== 'string' || !/^[a-f0-9-]{36}$/i.test(id)) ||
        !indices(a.correctedQuestions, episode.questions.length)) return null;
    if (!p || !indices(p.shadowedLines, episode.lines.length) || !indices(p.recordedLines, episode.lines.length) || !indices(p.peekedLines, episode.lines.length) ||
        !Array.isArray(p.completedRoles) || p.completedRoles.length > episode.lines.length || p.completedRoles.some(role => !episode.lines.some(l => l[0] === role))) return null;
    return r;
  } catch { return null; }
}

export function restoredCorrections(corrected: number[], episode: ListeningEpisode): Record<number, number> {
  return Object.fromEntries(corrected.filter(i => episode.questions[i]).map(i => [i, episode.questions[i].answer]));
}
