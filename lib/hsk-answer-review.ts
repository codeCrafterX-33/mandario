// Import only from the completed-results route. Active exam payloads must never
// contain this dataset, which includes transcripts and correct-answer evidence.
import { answerReviewSignature } from "@/lib/answer-review-signature";
import data from "@/content/hsk-answer-review.json";
import advanced from "@/content/hsk56-answer-review.json";
import type { ScoredQuestion } from "@/lib/exam-scoring";
import type { AnswerReviewContent } from "@/lib/answer-review-types";

type SourceReview = AnswerReviewContent & { signature: string };
const reviews = { ...data, ...advanced } as unknown as Record<string, SourceReview>;

export function answerReviewFor(question: ScoredQuestion): AnswerReviewContent | undefined {
  const source = reviews[question.databaseId];
  // Old snapshots can use the same ID after an editor changes the question.
  // Enrich only the source question and its original answer/options.
  if (!source || source.signature !== answerReviewSignature(question)) return undefined;
  return {
    units: source.units,
    guide: source.guide,
    machineTranscript: source.machineTranscript,
    transcriptPending: source.transcriptPending,
  };
}
