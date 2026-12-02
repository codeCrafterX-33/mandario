import choices from "@/content/hsk2-native-listening-choices.json";
import type { QuestionPresentation } from "@/lib/hsk-paper";

type ChoiceRow = { sourceOptions: string[]; sourceImages: string[]; sourceQuestion: string; options: string[]; pinyin: string[] };
const rows = choices as Record<string, ChoiceRow>;

export function nativeHsk2ListeningChoices(id: string, question: string, options: string[], presentation: QuestionPresentation | null) {
  const row = rows[id];
  if (!row || question !== row.sourceQuestion
    || options.length !== row.sourceOptions.length || !options.every((option, i) => option === row.sourceOptions[i])
    || presentation?.imageUrls?.length !== row.sourceImages.length || !row.sourceImages.every((url, i) => presentation.imageUrls?.[i] === url)) return null;
  return row;
}
