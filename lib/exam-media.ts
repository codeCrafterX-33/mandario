import path from "node:path";
import { examRecordingRoot, isExamMediaFilename } from "./exam-recording-root.mjs";
import { HSK56_PAPER_CODES, hsk56PaperSlug } from "./hsk56-paper-codes";
import { HSK2_PAPER_CODES, hsk2PaperSlug } from "./hsk2-paper-codes";
import { HSK1_PAPER_CODES, hsk1PaperSlug } from "./hsk1-paper-codes";
import { HSK34_PAPER_CODES, hsk34PaperSlug } from "./hsk34-paper-codes";

// Explicitly registered papers only. Never expose source PDFs, transcripts, keys,
// or a filesystem path supplied by the caller.
const paperDirectories = new Map([
  ...HSK56_PAPER_CODES.map(code => [hsk56PaperSlug(code), code.toLowerCase()] as const),
  ...HSK1_PAPER_CODES.map(code => [hsk1PaperSlug(code), code.toLowerCase()] as const),
  ...HSK2_PAPER_CODES.map(code => [hsk2PaperSlug(code), code.toLowerCase()] as const),
  ...HSK34_PAPER_CODES.map(code => [hsk34PaperSlug(code), code.toLowerCase()] as const),
]);
export function registeredExamRecordings() {
  return Array.from(paperDirectories, ([slug, directory]) => ({ slug, directory }));
}

// Only the registered archive is known to follow the HSK 2.0 format.
export function isHsk20Paper(slug: string, code?: string) {
  const registered = paperDirectories.get(slug);
  return registered !== undefined && (code === undefined || registered === code.toLowerCase());
}

export function resolveExamMedia(slug: string, file: string) {
  const directory = paperDirectories.get(slug);
  if (!directory || !isExamMediaFilename(file)) return null;
  const questionNumber = /^q(\d+)/.exec(file);
  return {
    filename: path.join(examRecordingRoot(), directory, file),
    isReading: file.startsWith("reading-") || file.startsWith("r36-") || Boolean(questionNumber && Number(questionNumber[1]) >= (slug.startsWith("hsk-1-") ? 21 : 36)),
    isWriting: file.startsWith("writing-"),
  };
}
