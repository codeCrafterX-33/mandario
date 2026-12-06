import { emptyAssistance, emptySpeaking, qualifiesIndependent, union, type ListeningMeta, type AssistanceMeta, type SpeakingMeta } from './listening-measurement';
import { createHash } from 'node:crypto';
import { findListeningEpisode, type ListeningEpisode } from './listening-curriculum';

export class ListeningProgressError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export function listeningContentVersion(episode: ListeningEpisode) {
  return createHash('sha256').update(JSON.stringify({
    lines: episode.lines, questions: episode.questions,
  })).digest('hex').slice(0, 16);
}

export type ListeningSubmission = {
  attemptId: string; episodeId: string; contentVersion: string;
  firstAnswers: number[]; nextQuestion: number;
  measurementVersion?: 1; listeningMeta?: ListeningMeta; assistanceMeta?: AssistanceMeta; speakingMeta?: SpeakingMeta;
};

export function parseListeningSubmission(body: unknown): ListeningSubmission {
  if (!body || typeof body !== 'object') throw new ListeningProgressError('Invalid listening progress.', 400);
  const value = body as Record<string, unknown>;
  if (typeof value.attemptId !== 'string' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value.attemptId) ||
      typeof value.episodeId !== 'string') {
    throw new ListeningProgressError('Invalid listening attempt.', 400);
  }
  const episode = findListeningEpisode(value.episodeId);
  if (!episode) throw new ListeningProgressError('Listening episode not found.', 404);
  const version = listeningContentVersion(episode);
  if (value.contentVersion !== version) throw new ListeningProgressError('This episode has changed. Reload to practise the latest version.', 409);
  if (!Array.isArray(value.firstAnswers) || value.firstAnswers.length > episode.questions.length ||
      value.firstAnswers.some((answer, index) => !Number.isInteger(answer) || answer < 0 || answer >= episode.questions[index].options.length) ||
      !Number.isInteger(value.nextQuestion) || (value.nextQuestion as number) < 0 ||
      (value.nextQuestion as number) > value.firstAnswers.length) {
    throw new ListeningProgressError('Invalid listening answers.', 400);
  }
  const metrics = parseMeasurement(value, episode);
  return {
    ...metrics,
    attemptId: value.attemptId, episodeId: episode.id, contentVersion: version,
    firstAnswers: value.firstAnswers, nextQuestion: value.nextQuestion as number,
  };
}

export function mergeListeningProgress(
  existing: { firstAnswers: number[]; nextQuestion: number } | null,
  incoming: ListeningSubmission,
) {
  if (existing && existing.firstAnswers.slice(0, incoming.firstAnswers.length)
    .some((answer, index) => answer !== incoming.firstAnswers[index])) {
    throw new ListeningProgressError('Your answers have already been saved differently. Reload to continue.', 409);
  }
  const firstAnswers = existing && existing.firstAnswers.length > incoming.firstAnswers.length
    ? existing.firstAnswers : incoming.firstAnswers;
  const nextQuestion = Math.max(existing?.nextQuestion ?? 0, incoming.nextQuestion);
  const episode = findListeningEpisode(incoming.episodeId)!;
  const correctCount = firstAnswers.filter((answer, index) => answer === episode.questions[index].answer).length;
  return { firstAnswers, nextQuestion, correctCount, questionCount: episode.questions.length };
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ListeningProgressError('Invalid practice measurements.', 400);
  return value as Record<string, unknown>;
}
function bool(value: unknown): boolean {
  if (typeof value !== 'boolean') throw new ListeningProgressError('Invalid practice flag.', 400);
  return value;
}
function bounded(value: unknown, max: number, integer = true): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max || (integer && !Number.isInteger(value))) throw new ListeningProgressError('Invalid practice measurement.', 400);
  return value;
}
function indices(value: unknown, count: number): number[] {
  if (!Array.isArray(value) || value.length > count) throw new ListeningProgressError('Invalid practice lines.', 400);
  return union([], value.map(n => bounded(n, count - 1)));
}
export function parseMeasurement(value: Record<string, unknown>, episode: ListeningEpisode): Pick<ListeningSubmission, 'measurementVersion' | 'listeningMeta' | 'assistanceMeta' | 'speakingMeta'> {
  const result: Pick<ListeningSubmission, 'measurementVersion' | 'listeningMeta' | 'assistanceMeta' | 'speakingMeta'> = {};
  if (value.measurementVersion !== undefined) {
    if (value.measurementVersion !== 1) throw new ListeningProgressError('Unsupported measurement version.', 400);
    result.measurementVersion = 1;
    const m = object(value.listeningMeta);
    const playedRatio = bounded(m.playedRatio, 1, false), normalRatio = bounded(m.normalRatio, 1, false);
    if (normalRatio > playedRatio + .001) throw new ListeningProgressError('Invalid listening coverage.', 400);
    result.listeningMeta = { playedRatio, normalRatio, skippedAudio: bool(m.skippedAudio), repeated: bool(m.repeated), assistedBeforeCheck: bool(m.assistedBeforeCheck), checkStarted: bool(m.checkStarted) };
    if (Array.isArray(value.firstAnswers) && value.firstAnswers.length && !result.listeningMeta.checkStarted) throw new ListeningProgressError('Start the listening check before answering.', 400);
  } else if (value.listeningMeta !== undefined) throw new ListeningProgressError('Missing measurement version.', 400);
  if (value.assistanceMeta !== undefined) {
    const m = object(value.assistanceMeta);
    if (!Array.isArray(m.replayEvents) || m.replayEvents.length > 500 || m.replayEvents.some(id => typeof id !== 'string' || !/^[a-f0-9-]{36}$/i.test(id))) throw new ListeningProgressError('Invalid replay events.', 400);
    result.assistanceMeta = { slowModeUsed: bool(m.slowModeUsed), maxTranscriptLayer: bounded(m.maxTranscriptLayer, 3), replayEvents: union([], m.replayEvents), correctedQuestions: indices(m.correctedQuestions, episode.questions.length) };
  }
  if (value.speakingMeta !== undefined) {
    const m = object(value.speakingMeta), roles = [...new Set(episode.lines.map(l => l[0]))];
    if (!Array.isArray(m.completedRoles) || m.completedRoles.length > roles.length || m.completedRoles.some(r => !roles.includes(r))) throw new ListeningProgressError('Invalid role.', 400);
    result.speakingMeta = { shadowedLines: indices(m.shadowedLines, episode.lines.length), recordedLines: indices(m.recordedLines, episode.lines.length), peekedLines: indices(m.peekedLines, episode.lines.length), completedRoles: union([], m.completedRoles) };
  }
  return result;
}

type StoredMeasurement = { measurementVersion?: number | null; listeningMeta?: unknown; assistanceMeta?: unknown; speakingMeta?: unknown; independentScore?: number | null; firstAnswers: number[] };
export function mergeListeningMeasurement(existing: StoredMeasurement | null, incoming: ListeningSubmission, correctCount: number, complete: boolean, priorAttempt: boolean) {
  const previousListening = existing?.listeningMeta as ListeningMeta | null;
  // Never upgrade legacy rows into measured independent attempts.
  const version = existing ? existing.measurementVersion ?? null : incoming.measurementVersion ?? null;
  let listening = previousListening ?? incoming.listeningMeta ?? null;
  if (version === 1 && incoming.listeningMeta && (!existing || existing.firstAnswers.length < findListeningEpisode(incoming.episodeId)!.questions.length)) {
    const next = incoming.listeningMeta;
    listening = { ...next,
      playedRatio: existing?.firstAnswers.length ? previousListening?.playedRatio ?? 0 : Math.max(previousListening?.playedRatio ?? 0, next.playedRatio),
      normalRatio: existing?.firstAnswers.length ? previousListening?.normalRatio ?? 0 : Math.max(previousListening?.normalRatio ?? 0, next.normalRatio),
      skippedAudio: Boolean(previousListening?.skippedAudio || next.skippedAudio),
      assistedBeforeCheck: Boolean(previousListening?.assistedBeforeCheck || next.assistedBeforeCheck),
      repeated: Boolean(priorAttempt || previousListening?.repeated || next.repeated),
      checkStarted: Boolean(previousListening?.checkStarted || next.checkStarted),
    };
  }
  // Older clients cannot establish an independent baseline for newly added answers.
  if (version === 1 && listening && !incoming.listeningMeta && incoming.firstAnswers.length > (existing?.firstAnswers.length ?? 0)) {
    listening = { ...listening, assistedBeforeCheck: true };
  }
  const a = (existing?.assistanceMeta as AssistanceMeta) ?? emptyAssistance(), b = incoming.assistanceMeta ?? emptyAssistance();
  const x = (existing?.speakingMeta as SpeakingMeta) ?? emptySpeaking(), y = incoming.speakingMeta ?? emptySpeaking();
  return {
    measurementVersion: version,
    independentScore: version === 1 && listening && complete && qualifiesIndependent(listening) ? correctCount : null,
    ...(listening ? { listeningMeta: listening } : {}),
    assistanceMeta: { slowModeUsed: a.slowModeUsed || b.slowModeUsed, maxTranscriptLayer: Math.max(a.maxTranscriptLayer, b.maxTranscriptLayer), replayEvents: union(a.replayEvents, b.replayEvents).slice(0, 500), correctedQuestions: union(a.correctedQuestions, b.correctedQuestions) },
    speakingMeta: { shadowedLines: union(x.shadowedLines, y.shadowedLines), recordedLines: union(x.recordedLines, y.recordedLines), completedRoles: union(x.completedRoles, y.completedRoles), peekedLines: union(x.peekedLines, y.peekedLines) },
  };
}
