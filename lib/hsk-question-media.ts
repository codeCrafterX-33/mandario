import hsk1Media from "@/content/hsk1-question-media.json";
import hsk1Examples from "@/content/hsk1-question-examples.json";
import hsk4Media from "@/content/hsk4-question-media.json";
import hsk4Examples from "@/content/hsk4-question-examples.json";
import exampleIndex from "@/content/hsk2-question-examples.json";
import mediaIndex from "@/content/hsk2-question-media.json";
import hsk3Media from "@/content/hsk3-question-media.json";
import hsk3Examples from "@/content/hsk3-question-examples.json";
import type { QuestionPresentation } from "@/lib/hsk-paper";

type QuestionMedia = { sourceImages: string[]; images: string[]; choiceCount?: number; part?: string };
const media: Record<string, QuestionMedia> = { ...hsk1Media, ...mediaIndex, ...hsk3Media, ...hsk4Media };
const examples: Record<string, string[]> = { ...hsk1Examples, ...exampleIndex, ...hsk3Examples, ...hsk4Examples };

// Apply the same presentation to database rows and immutable attempt snapshots.
// Matching the original references prevents changing an edited question's media.
export function focusedQuestionMedia(id: string, presentation: QuestionPresentation | null): QuestionPresentation | null {
  if (!presentation) return presentation;
  const entry = media[id];
  if (entry && (presentation.imageUrls?.length !== entry.sourceImages.length ||
      !entry.sourceImages.every((url, i) => presentation.imageUrls?.[i] === url))) return presentation;
  const exampleImages = examples[id];
  if (!entry && !exampleImages) return presentation;
  return { ...presentation, ...(entry ? { imageUrls: entry.images, ...(entry.part ? { part: entry.part } : {}), ...(entry.choiceCount ? { choiceCount: entry.choiceCount } : {}) } : {}), ...(exampleImages ? { exampleImages } : {}) };
}
