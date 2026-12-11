import { QuestionSection } from "@/generated/prisma/enums";

export type PaperConfig = { code: string; audioUrl: string; listeningSeconds: number; transferSeconds: number; readingSeconds: number; writingSeconds?: number };
export type RubySegment = { text: string; pinyin?: string };
export type QuestionPresentation = { number: number; part: string; choiceCount?: number; imageUrl?: string; imageUrls?: string[]; exampleImages?: string[]; optionImages?: string[]; optionPinyin?: string[]; body?: RubySegment[]; statement?: RubySegment[]; optionRuby?: RubySegment[][]; responseMode?: "TEXT_EXACT" | "TEXT_REVIEW" };
export const ONE_HOUR_PAPER_SECONDS = 60 * 60;

export function parsePaperConfig(value: unknown): PaperConfig | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (typeof v.code !== "string" || typeof v.audioUrl !== "string" || !v.audioUrl.startsWith("/api/exam-media/")) return null;
  if (![v.listeningSeconds, v.readingSeconds].every(n => typeof n === "number" && Number.isInteger(n) && n > 0 && n <= 7200)) return null;
  if (typeof v.transferSeconds !== "number" || !Number.isInteger(v.transferSeconds) || v.transferSeconds < 0 || v.transferSeconds > 7200) return null;
  if (v.writingSeconds !== undefined && (typeof v.writingSeconds !== "number" || !Number.isInteger(v.writingSeconds) || v.writingSeconds <= 0 || v.writingSeconds > 7200)) return null;
  return v as PaperConfig;
}
export function parseQuestionPresentation(value: unknown): QuestionPresentation | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const safeUrl = (s: unknown) => typeof s === "string" && /^\/api\/exam-media\/[a-z0-9-]+\/[a-z0-9-]+\.webp$/.test(s);
  if (typeof v.number !== "number" || !Number.isInteger(v.number) || v.number < 1 || typeof v.part !== "string") return null;
  if (v.choiceCount !== undefined && (typeof v.choiceCount !== "number" || !Number.isInteger(v.choiceCount) || v.choiceCount < 2 || v.choiceCount > 6)) return null;
  if (v.imageUrl !== undefined && !safeUrl(v.imageUrl)) return null;
  if (v.imageUrls !== undefined && (!Array.isArray(v.imageUrls) || v.imageUrls.length === 0 || !v.imageUrls.every(safeUrl) || new Set(v.imageUrls).size !== v.imageUrls.length)) return null;
  if (v.exampleImages !== undefined && (!Array.isArray(v.exampleImages) || v.exampleImages.length === 0 || !v.exampleImages.every(safeUrl))) return null;
  if (v.optionImages !== undefined && (!Array.isArray(v.optionImages) || !v.optionImages.every(safeUrl))) return null;
  if (v.optionPinyin !== undefined && (!Array.isArray(v.optionPinyin) || !v.optionPinyin.every(s => typeof s === "string"))) return null;
  const validRuby = (line: unknown) => Array.isArray(line) && line.length > 0 && line.every(piece => piece && typeof piece === "object" && typeof piece.text === "string" && (piece.pinyin === undefined || typeof piece.pinyin === "string"));
  if (v.body !== undefined && !validRuby(v.body)) return null;
  if (v.statement !== undefined && !validRuby(v.statement)) return null;
  if (v.optionRuby !== undefined && (!Array.isArray(v.optionRuby) || !v.optionRuby.every(validRuby))) return null;
  if (v.responseMode !== undefined && v.responseMode !== "TEXT_EXACT" && v.responseMode !== "TEXT_REVIEW") return null;
  return v as QuestionPresentation;
}
export function paperDuration(config: PaperConfig) { return config.listeningSeconds + config.transferSeconds + config.readingSeconds + (config.writingSeconds ?? 0); }
export function withOneHourPaperDuration(config: PaperConfig): PaperConfig {
  const readingSeconds = ONE_HOUR_PAPER_SECONDS - config.listeningSeconds - config.transferSeconds;
  if (readingSeconds <= 0) throw new Error("Listening and transfer phases must fit within the one-hour paper timer");
  return { ...config, readingSeconds };
}
export function formatPaperTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  if (remainingSeconds === 0) return `${minutes} min`;
  if (minutes === 0) return `${remainingSeconds} sec`;
  return `${minutes} min ${remainingSeconds} sec`;
}
export function getPaperPhase(config: PaperConfig, startedAtMs: number, nowMs = Date.now()) {
  const elapsed = Math.max(0, Math.floor((nowMs - startedAtMs) / 1000));
  const listeningEnd = config.listeningSeconds;
  const readingStart = listeningEnd + config.transferSeconds;
  const writingStart = readingStart + config.readingSeconds;
  const end = writingStart + (config.writingSeconds ?? 0);
  const phase = elapsed < listeningEnd ? "LISTENING" : elapsed < readingStart ? "TRANSFER" : elapsed < writingStart ? "READING" : elapsed < end ? "WRITING" : "FINISHED";
  const secondsLeft = Math.max(0, (phase === "LISTENING" ? listeningEnd : phase === "TRANSFER" ? readingStart : phase === "READING" ? writingStart : end) - elapsed);
  return { phase, secondsLeft, elapsed };
}
export function canEditPaperSection(section: QuestionSection, config: PaperConfig, startedAtMs: number, nowMs = Date.now()) {
  const { phase } = getPaperPhase(config, startedAtMs, nowMs);
  return section === QuestionSection.LISTENING ? phase === "LISTENING" || phase === "TRANSFER" :
    section === QuestionSection.READING ? ["LISTENING", "TRANSFER", "READING"].includes(phase) : section === QuestionSection.WRITING && phase !== "FINISHED";
}
export function snapshotPaperConfig(snapshot: unknown) {
  return snapshot && typeof snapshot === "object" && !Array.isArray(snapshot) ? parsePaperConfig((snapshot as Record<string, unknown>).paper) : null;
}

// Preserve the full reading/writing allocation when review time is skipped.
export function startReadingAfterReview(config: PaperConfig, startedAtMs: number, nowMs: number) {
  const phase = getPaperPhase(config, startedAtMs, nowMs);
  if (phase.phase !== "TRANSFER") throw new Error("Reading can start early only during listening review time.");
  const transferSeconds = phase.elapsed - config.listeningSeconds;
  return { paper: { ...config, transferSeconds }, skippedSeconds: config.transferSeconds - transferSeconds };
}

/** Name only the sections actually present; a paper's HSK level isn't its coverage. */
export function paperSectionLabel(sections: readonly string[]) {
  const titles = ["LISTENING", "READING", "VOCABULARY", "GRAMMAR", "WRITING"]
    .filter(section => sections.includes(section)).map(section => section.toLowerCase());
  if (!titles.length) return "Practice paper";
  const last = titles.pop()!;
  const label = titles.length ? `${titles.join(", ")} and ${last}` : last;
  return `${label[0].toUpperCase()}${label.slice(1)} practice`;
}
