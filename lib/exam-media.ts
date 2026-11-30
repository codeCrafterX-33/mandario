import path from "node:path";

// Explicitly registered papers only. Never expose source PDFs, transcripts, keys,
// or a filesystem path supplied by the caller.
const paperDirectories = new Map([
  ["hsk-2-h21004", "h21004"],
  ["hsk-2-h20901", "h20901"],
]);
const allowedFile = /^(?:listening\.mp3|q(?:[1-9]|[1-5]\d|60)\.webp|l11-[0-5]\.webp|l16-[0-4]\.webp|r36-[0-5]\.webp)$/;

export function resolveExamMedia(slug: string, file: string) {
  const directory = paperDirectories.get(slug);
  if (!directory || !allowedFile.test(file)) return null;
  const questionNumber = /^q(\d+)/.exec(file);
  return {
    filename: path.join(process.cwd(), "storage", "exams", directory, file),
    isReading: file.startsWith("r36-") || Boolean(questionNumber && Number(questionNumber[1]) >= 36),
  };
}
