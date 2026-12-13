import path from "node:path";
import { HSK56_PAPER_CODES, hsk56PaperSlug } from "@/lib/hsk56-paper-codes";
import { HSK2_PAPER_CODES, hsk2PaperSlug } from "@/lib/hsk2-paper-codes";
import { HSK1_PAPER_CODES, hsk1PaperSlug } from "@/lib/hsk1-paper-codes";
import { HSK34_PAPER_CODES, hsk34PaperSlug } from "@/lib/hsk34-paper-codes";

// Explicitly registered papers only. Never expose source PDFs, transcripts, keys,
// or a filesystem path supplied by the caller.
const paperDirectories = new Map([
  ...HSK56_PAPER_CODES.map(code => [hsk56PaperSlug(code), code.toLowerCase()] as const),
  ...HSK1_PAPER_CODES.map(code => [hsk1PaperSlug(code), code.toLowerCase()] as const),
  ...HSK2_PAPER_CODES.map(code => [hsk2PaperSlug(code), code.toLowerCase()] as const),
  ...HSK34_PAPER_CODES.map(code => [hsk34PaperSlug(code), code.toLowerCase()] as const),
]);
const allowedFile = /^(?:listening\.mp3|(?:listening|reading|writing)-(?:choice-[1-9]\d{0,2}-[a-f]|page-[1-9]\d?|question-[1-9]\d{0,2}-[1-9]|example-[1-9]\d?)\.webp|q(?:[1-9]|[1-5]\d|60)\.webp|l11-[0-5]\.webp|l16-[0-4]\.webp|r36-[0-5]\.webp)$/;

// Only the registered archive is known to follow the HSK 2.0 format.
export function isHsk20Paper(slug: string, code?: string) {
  const registered = paperDirectories.get(slug);
  return registered !== undefined && (code === undefined || registered === code.toLowerCase());
}

export function resolveExamMedia(slug: string, file: string) {
  const directory = paperDirectories.get(slug);
  if (!directory || !allowedFile.test(file)) return null;
  const questionNumber = /^q(\d+)/.exec(file);
  return {
    filename: path.join(process.cwd(), "storage", "exams", directory, file),
    isReading: file.startsWith("reading-") || file.startsWith("r36-") || Boolean(questionNumber && Number(questionNumber[1]) >= (slug.startsWith("hsk-1-") ? 21 : 36)),
    isWriting: file.startsWith("writing-"),
  };
}
