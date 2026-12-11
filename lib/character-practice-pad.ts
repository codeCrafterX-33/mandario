import type { CharacterJson } from "hanzi-writer";

export type PadMode = "watch" | "trace" | "memory";
export type PadResult = { misses: number; assisted: boolean; graded: boolean };
export type LocalStrokeData = {
  strokes: readonly string[];
  medians: readonly (readonly (readonly number[])[])[];
  radStrokes?: readonly number[];
};

/** Painted outlines are not enough to judge a stroke's location and direction. */
export function normalizeStrokes(input: unknown): CharacterJson | null {
  if (!input || typeof input !== "object") return null;
  const { strokes, medians, radStrokes } = input as Partial<CharacterJson>;
  if (!Array.isArray(strokes) || !strokes.length || !strokes.every(p => typeof p === "string" && p.trim())) return null;
  if (!Array.isArray(medians) || medians.length !== strokes.length || !medians.every(
    stroke => Array.isArray(stroke) && stroke.length >= 2 && stroke.every(
      point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite)
    )
  )) return null;
  return { strokes, medians, ...(Array.isArray(radStrokes) ? { radStrokes } : {}) };
}

export function resultForPad(mode: PadMode, verified: boolean, misses: number, hinted: boolean): PadResult {
  return { misses, assisted: mode === "trace" || hinted, graded: mode !== "watch" && verified };
}

/** The session shell controls stage transitions and ungraded exits. Only a checked
 * recall attempt should submit its result automatically. */
export function shouldAutoScore(managed: boolean, mode: PadMode, usable: boolean, complete: boolean) {
  return managed && mode === "memory" && usable && complete;
}
