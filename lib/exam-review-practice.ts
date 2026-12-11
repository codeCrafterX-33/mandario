import type { ScoredQuestion } from './exam-scoring';

export const RETRY_SET_SIZE = 5;
export const RETRY_DELAY_MS = 3 * 24 * 60 * 60 * 1000;

export function canRetryQuestion(question: ScoredQuestion, flags: number[]) {
  return question.presentation?.responseMode !== 'TEXT_REVIEW' &&
    (question.status === 'incorrect' || flags.includes(question.id));
}

export function isRetryDue(state: { nextReviewAt: Date | null } | undefined, now: Date) {
  return !state || (state.nextReviewAt !== null && state.nextReviewAt <= now);
}

export type RetryQuestion = Pick<ScoredQuestion, 'id' | 'databaseId' | 'question' | 'section' | 'options' | 'presentation' | 'audioUrl' | 'pinyin'> & {
  attemptId: string; examTitle: string; paperAudio: string | null; dueAt: string | null;
};
