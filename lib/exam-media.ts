import path from "node:path";
import { HSK2_PAPER_CODES, hsk2PaperSlug } from "@/lib/hsk2-paper-codes";

// Explicitly registered papers only. Never expose source PDFs, transcripts, keys,
// or a filesystem path supplied by the caller.
const paperDirectories = new Map(HSK2_PAPER_CODES.map(code => [hsk2PaperSlug(code), code.toLowerCase()]));
const allowedFile = /^(?:listening\.mp3|(?:listening|reading)-page-[1-9]\d?\.webp|q(?:[1-9]|[1-5]\d|60)\.webp|l11-[0-5]\.webp|l16-[0-4]\.webp|r36-[0-5]\.webp)$/;

export function resolveExamMedia(slug: string, file: string) {
  const directory = paperDirectories.get(slug);
  if (!directory || !allowedFile.test(file)) return null;
  const questionNumber = /^q(\d+)/.exec(file);
  return {
    filename: path.join(process.cwd(), "storage", "exams", directory, file),
    isReading: file.startsWith("reading-page-") || file.startsWith("r36-") || Boolean(questionNumber && Number(questionNumber[1]) >= 36),
  };
}
