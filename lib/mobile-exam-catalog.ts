import { parsePaperConfig } from "@/lib/hsk-paper";
import { getHskPaperScope, type SectionCount } from "@/lib/hsk-paper-scope";

export const mobileExamSelect = {
  id: true, title: true, slug: true, price: true, duration: true,
  questionCount: true, hskLevel: true, examType: true, subjects: true,
  allowPinyinToggle: true, paperConfig: true,
} as const;

type Summary = {
  slug: string;
  title: string;
  questionCount: number;
  price: unknown;
  hskLevel: number | null;
  paperConfig?: unknown;
};

export function mobileExamSummary(exam: Summary, sections: SectionCount[] = []) {
  const { paperConfig, ...summary } = exam;
  const paper = parsePaperConfig(paperConfig);
  // The short diagnostics in the seed and offline preview predate the archive.
  let title = exam.title;
  if (exam.slug === "free-hsk-1-mock" && exam.questionCount === 5) title = "Free HSK 1 practice set";
  if (exam.slug === "hsk-3-comprehensive-mock" && exam.questionCount === 3) title = "HSK 3 practice set";
  return {
    ...summary,
    title,
    price: Number(exam.price),
    paper: paper ? getHskPaperScope(exam, paper.code, sections) : null,
  };
}
