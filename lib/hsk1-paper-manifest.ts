import { AnswerOption, QuestionSection } from "@/generated/prisma/enums";
import { parsePaperConfig, parseQuestionPresentation } from "@/lib/hsk-paper";
import { hsk1PaperSlug, type Hsk1PaperCode } from "@/lib/hsk1-paper-codes";
import type { HskPaperManifest } from "@/lib/hsk-paper-manifest";

export function validateHsk1PaperManifest(value: unknown, code: Hsk1PaperCode): HskPaperManifest {
  if (!value || typeof value !== "object") throw new Error(`Invalid ${code} manifest`);
  const paper = value as Record<string, unknown>;
  const slug = hsk1PaperSlug(code);
  const timing = parsePaperConfig(paper.paperConfig);
  if (paper.code !== code || paper.slug !== slug || typeof paper.title !== "string" || !paper.title.trim() ||
    !timing || timing.code !== code || timing.audioUrl !== `/api/exam-media/${slug}/listening.mp3` ||
    !Array.isArray(paper.questions) || paper.questions.length !== 40) throw new Error(`Invalid ${code} manifest`);
  for (const [index, entry] of paper.questions.entries()) {
    const n = index + 1;
    const q = entry as Record<string, unknown>;
    const presentation = parseQuestionPresentation(q?.presentation);
    const count = n <= 5 || (n >= 21 && n <= 25) ? 2 :
      (n >= 6 && n <= 10) || (n >= 16 && n <= 20) ? 3 : 6;
    const options = q?.options;
    if (q?.id !== `${code.toLowerCase()}-q${String(n).padStart(2, "0")}` ||
      q.section !== (n <= 20 ? QuestionSection.LISTENING : QuestionSection.READING) ||
      typeof q.questionText !== "string" || !q.questionText.trim() ||
      typeof q.explanation !== "string" || !q.explanation.trim() ||
      !presentation || presentation.number !== n || !presentation.part.trim() ||
      !presentation.imageUrls?.length ||
      presentation.imageUrls.some(url => !url.startsWith(`/api/exam-media/${slug}/${n <= 20 ? "listening" : "reading"}-page-`)) ||
      !Array.isArray(options) || options.length !== count ||
      !options.every(s => typeof s === "string" && s.trim()) ||
      new Set(options).size !== count ||
      typeof q.correctAnswer !== "string" || !Object.values(AnswerOption).includes(q.correctAnswer as AnswerOption) ||
      !options[q.correctAnswer.charCodeAt(0) - 65]) throw new Error(`Invalid ${code} question ${n}`);
  }
  return value as HskPaperManifest;
}
