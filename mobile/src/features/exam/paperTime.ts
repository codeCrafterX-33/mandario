import { ONE_HOUR_PAPER_SECONDS, formatPaperTime, paperDuration, type PaperTiming } from "../../../../lib/hsk-paper-time";
import type { MobileExamDetailResponse } from "@/api/types";

export { formatPaperTime };

export function paperTiming({ exam, listening }: MobileExamDetailResponse): PaperTiming | null {
  if (!listening) return null;
  const { listeningSeconds, transferSeconds, readingSeconds, writingSeconds } = listening;
  if (transferSeconds != null && readingSeconds != null) {
    return { listeningSeconds, transferSeconds, readingSeconds, writingSeconds };
  }
  // Compatibility with servers that only return the listening time. The
  // registered HSK 2.0 archive has fixed section allocations per level;
  // its HSK 2 importer assigns the remainder of one hour to reading.
  const level = exam.hskLevel;
  if (!level || exam.paper?.edition !== "HSK 2.0" || exam.paper.writingCount ||
      !Number.isInteger(listeningSeconds) || listeningSeconds <= 0) return null;
  const transfer = (level <= 2 ? 3 : 5) * 60;
  const reading = level === 2 ? ONE_HOUR_PAPER_SECONDS - transfer - listeningSeconds
    : [0, 17, 0, 30, 40, 45, 50][level] * 60;
  const timing = { listeningSeconds, transferSeconds: transfer, readingSeconds: reading };
  // Never guess for a different or custom format.
  return reading > 0 && Math.ceil(paperDuration(timing) / 60) === exam.duration ? timing : null;
}

export function examDuration(detail: MobileExamDetailResponse) {
  const timing = paperTiming(detail);
  return timing ? formatPaperTime(paperDuration(timing)) : `${detail.exam.duration} minutes`;
}
