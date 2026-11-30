import { QuestionSection } from "@/generated/prisma/enums";

export type PaperConfig = { code: string; audioUrl: string; listeningSeconds: number; transferSeconds: number; readingSeconds: number };
export type RubySegment = { text: string; pinyin?: string };
export type QuestionPresentation = { number: number; part: string; imageUrl?: string; optionImages?: string[]; optionPinyin?: string[]; body?: RubySegment[]; statement?: RubySegment[]; optionRuby?: RubySegment[][] };

export function parsePaperConfig(value: unknown): PaperConfig | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (typeof v.code !== "string" || typeof v.audioUrl !== "string" || !v.audioUrl.startsWith("/api/exam-media/")) return null;
  if (![v.listeningSeconds, v.transferSeconds, v.readingSeconds].every(n => typeof n === "number" && Number.isInteger(n) && n > 0 && n <= 7200)) return null;
  return v as PaperConfig;
}
export function parseQuestionPresentation(value: unknown): QuestionPresentation | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const safeUrl = (s: unknown) => typeof s === "string" && /^\/api\/exam-media\/[a-z0-9-]+\/[a-z0-9-]+\.webp$/.test(s);
  if (typeof v.number !== "number" || !Number.isInteger(v.number) || v.number < 1 || typeof v.part !== "string") return null;
  if (v.imageUrl !== undefined && !safeUrl(v.imageUrl)) return null;
  if (v.optionImages !== undefined && (!Array.isArray(v.optionImages) || !v.optionImages.every(safeUrl))) return null;
  if (v.optionPinyin !== undefined && (!Array.isArray(v.optionPinyin) || !v.optionPinyin.every(s => typeof s === "string"))) return null;
  const validRuby = (line: unknown) => Array.isArray(line) && line.length > 0 && line.every(piece => piece && typeof piece === "object" && typeof piece.text === "string" && (piece.pinyin === undefined || typeof piece.pinyin === "string"));
  if (v.body !== undefined && !validRuby(v.body)) return null;
  if (v.statement !== undefined && !validRuby(v.statement)) return null;
  if (v.optionRuby !== undefined && (!Array.isArray(v.optionRuby) || !v.optionRuby.every(validRuby))) return null;
  return v as QuestionPresentation;
}
export function paperDuration(config: PaperConfig) { return config.listeningSeconds + config.transferSeconds + config.readingSeconds; }
export function getPaperPhase(config: PaperConfig, startedAtMs: number, nowMs = Date.now()) {
  const elapsed = Math.max(0, Math.floor((nowMs - startedAtMs) / 1000));
  const listeningEnd = config.listeningSeconds;
  const readingStart = listeningEnd + config.transferSeconds;
  const end = readingStart + config.readingSeconds;
  const phase = elapsed < listeningEnd ? "LISTENING" : elapsed < readingStart ? "TRANSFER" : elapsed < end ? "READING" : "FINISHED";
  const secondsLeft = Math.max(0, (phase === "LISTENING" ? listeningEnd : phase === "TRANSFER" ? readingStart : end) - elapsed);
  return { phase, secondsLeft, elapsed };
}
export function canEditPaperSection(section: QuestionSection, config: PaperConfig, startedAtMs: number, nowMs = Date.now()) {
  const { phase } = getPaperPhase(config, startedAtMs, nowMs);
  return section === QuestionSection.LISTENING ? phase === "LISTENING" || phase === "TRANSFER" : section === QuestionSection.READING && phase === "READING";
}
export function snapshotPaperConfig(snapshot: unknown) {
  return snapshot && typeof snapshot === "object" && !Array.isArray(snapshot) ? parsePaperConfig((snapshot as Record<string, unknown>).paper) : null;
}
