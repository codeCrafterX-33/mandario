import { isHsk20Paper } from "@/lib/exam-media";

export type SectionCount = { section: string; count?: number };

// Both a single paper's question rows and the catalogue's grouped counts
// describe the same scope. Titles and subject tags are not section evidence.
export function getHskPaperScope(
  exam: { slug: string; hskLevel: number | null },
  code: string | undefined,
  sections: SectionCount[],
) {
  let listeningCount = 0, readingCount = 0, writingCount = 0, otherCount = 0;
  for (const { section, count = 1 } of sections) {
    if (section === "LISTENING") listeningCount += count;
    else if (section === "READING") readingCount += count;
    else if (section === "WRITING") writingCount += count;
    else otherCount += count;
  }
  const edition = code && isHsk20Paper(exam.slug, code) ? "HSK 2.0" : null;
  const fullPaper = edition && writingCount === 0 && otherCount === 0 && (
    (exam.hskLevel === 1 && listeningCount === 20 && readingCount === 20) ||
    (exam.hskLevel === 2 && listeningCount === 35 && readingCount === 25)
  );
  const scope = fullPaper ? "Full paper"
    : writingCount ? "Listening, reading and writing practice"
    : "Listening and reading practice";
  return { edition, scope, listeningCount, readingCount, writingCount };
}
