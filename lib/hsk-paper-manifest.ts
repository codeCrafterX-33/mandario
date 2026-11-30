import { AnswerOption, QuestionSection } from "@/generated/prisma/enums";
import { parsePaperConfig, parseQuestionPresentation, type PaperConfig, type QuestionPresentation } from "@/lib/hsk-paper";
import { hsk2PaperSlug, type Hsk2PaperCode } from "@/lib/hsk2-paper-codes";

export type HskPaperQuestion = {
  id: string;
  section: QuestionSection;
  questionText: string;
  options: string[];
  correctAnswer: AnswerOption;
  explanation: string;
  presentation: QuestionPresentation;
};
export type HskPaperManifest = {
  code: string;
  slug: string;
  title: string;
  paperConfig: PaperConfig;
  questions: HskPaperQuestion[];
};

// Source files are private import inputs. Reject partial papers and shifted answer
// banks before creating an exam or touching an existing one.
export function validateHskPaperManifest(value: unknown, code: Hsk2PaperCode): HskPaperManifest {
  if (!value || typeof value !== "object") throw new Error("Invalid paper manifest");
  const paper = value as Record<string, unknown>;
  const timing = parsePaperConfig(paper.paperConfig);
  const slug = hsk2PaperSlug(code);
  if (
    paper.code !== code || paper.slug !== slug ||
    typeof paper.title !== "string" || !paper.title.trim() ||
    !timing || timing.code !== paper.code || timing.audioUrl !== `/api/exam-media/${slug}/listening.mp3` ||
    !Array.isArray(paper.questions) || paper.questions.length !== 60
  ) throw new Error(`Invalid ${code} manifest`);

  for (const [index, value] of paper.questions.entries()) {
    const number = index + 1;
    const invalid = `Invalid ${code} question ${number}`;
    if (!value || typeof value !== "object") throw new Error(invalid);
    const q = value as Record<string, unknown>;
    const presentation = parseQuestionPresentation(q.presentation);
    const optionCount = number <= 10 || (number >= 46 && number <= 50) ? 2
      : number >= 21 && number <= 35 ? 3
      : (number >= 16 && number <= 20) || number >= 56 ? 5 : 6;
    if (
      q.id !== `${code.toLowerCase()}-q${String(number).padStart(2, "0")}` ||
      q.section !== (number <= 35 ? QuestionSection.LISTENING : QuestionSection.READING) ||
      typeof q.questionText !== "string" || !q.questionText.trim() ||
      typeof q.explanation !== "string" || !q.explanation.trim() ||
      !presentation || presentation.number !== number || !presentation.part.trim()
    ) throw new Error(invalid);
    const options = q.options;
    if (
      !Array.isArray(options) || options.length !== optionCount ||
      !options.every(s => typeof s === "string" && s.trim()) || new Set(options).size !== optionCount ||
      typeof q.correctAnswer !== "string" || !Object.values(AnswerOption).includes(q.correctAnswer as AnswerOption) ||
      !options[q.correctAnswer.charCodeAt(0) - 65]
    ) throw new Error(`${invalid}: answer choices`);
    for (const url of [presentation.imageUrl, ...(presentation.imageUrls ?? []), ...(presentation.optionImages ?? [])].filter((s): s is string => Boolean(s))) {
      if (!url.startsWith(`/api/exam-media/${slug}/`)) throw new Error(`${invalid}: cross-paper asset`);
    }
    const expectedPagePrefix = `/api/exam-media/${slug}/${number <= 35 ? "listening" : "reading"}-page-`;
    if (presentation.imageUrls?.some(url => !url.startsWith(expectedPagePrefix))) throw new Error(`${invalid}: wrong-phase source page`);
    if (presentation.optionImages && presentation.optionImages.length !== optionCount) throw new Error(`${invalid}: picture choices`);
    if (presentation.optionPinyin && presentation.optionPinyin.length !== optionCount) throw new Error(`${invalid}: pinyin choices`);
    // Older H21004 choices include pinyin after a separator; native ruby still
    // needs to describe the same hanzi choice in the same answer-bank position.
    if (presentation.optionRuby && (
      presentation.optionRuby.length !== optionCount ||
      presentation.optionRuby.some((segments, i) => segments.map(s => s.text).join("") !== options[i].split(/\\n|\n| · /)[0])
    )) throw new Error(`${invalid}: ruby choice order`);
  }
  return value as HskPaperManifest;
}
