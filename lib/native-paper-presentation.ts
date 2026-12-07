import hsk2 from "@/content/hsk2-native-presentation.json";
import hsk134 from "@/content/hsk134-native-presentation.json";
import { answerReviewSignature } from "@/lib/answer-review-signature";
import type { ExamQuestion } from "@/lib/exam-questions";
import type { RubySegment } from "@/lib/hsk-paper";

type NativePresentation = {
  sourceSignature: string;
  body?: RubySegment[];
  statement?: RubySegment[];
  options?: string[];
  optionRuby?: RubySegment[][];
  optionImages?: string[];
  removeImages?: string[];
  images?: string[];
};
const presentations: Record<string, NativePresentation> = { ...hsk2, ...hsk134 };

export function nativePaperPresentation(question: ExamQuestion): ExamQuestion {
  const entry = presentations[question.databaseId];
  if (!entry || !question.presentation || entry.sourceSignature !== answerReviewSignature(question)) return question;
  if (entry.options && entry.options.length !== question.options.length) return question;
  const removed = new Set(entry.removeImages);
  const images = entry.images ?? question.presentation.imageUrls?.filter(url => !removed.has(url));
  const presentation = { ...question.presentation };
  delete presentation.imageUrls;
  return { ...question,
    options: entry.options ?? question.options,
    presentation: { ...presentation,
      ...(images?.length ? { imageUrls: images } : {}),
      ...(entry.body ? { body: entry.body } : {}),
      ...(entry.statement ? { statement: entry.statement } : {}),
      ...(entry.optionRuby ? { optionRuby: entry.optionRuby } : {}),
      ...(entry.optionImages ? { optionImages: entry.optionImages } : {}),
    },
  };
}
