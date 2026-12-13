import { splitPinyinTokens, splitConcatenatedPinyinToken, detectPinyinTone, mandarinToneColors } from "../../../../lib/pinyin-typing";

export const lessonReadingKey = "mandario:lesson-reading:v1";
export const lessonTextSizes = [
  { id: "md", label: "A", name: "Standard text size", scale: 1 },
  { id: "lg", label: "A+", name: "Large text size", scale: 1.13 },
  { id: "xl", label: "A++", name: "Extra large text size", scale: 1.26 },
] as const;
export type LessonTextSize = (typeof lessonTextSizes)[number]["id"];
export type LessonReading = { pinyin: boolean; size: LessonTextSize; tipDismissed: boolean };
export const lessonToneColors = mandarinToneColors;

export function readLessonReading(raw: string | null, defaultPinyin: boolean): LessonReading {
  const defaults: LessonReading = { pinyin: defaultPinyin, size: "md", tipDismissed: false };
  try {
    const value = JSON.parse(raw ?? "null") as Partial<LessonReading> | null;
    return {
      pinyin: typeof value?.pinyin === "boolean" ? value.pinyin : defaultPinyin,
      size: value?.size === "lg" || value?.size === "xl" ? value.size : "md",
      tipDismissed: value?.tipDismissed === true,
    };
  } catch { return defaults; }
}

export function lessonTitleRuby(chinese: string, pinyin: string) {
  const glyphs = Array.from(chinese);
  const syllables = splitPinyinTokens(pinyin).filter(token => token.tone !== null)
    .flatMap(token => splitConcatenatedPinyinToken(token.text));
  const isHanzi = (char: string) => /\p{Script=Han}/u.test(char);
  if (glyphs.filter(isHanzi).length !== syllables.length) return null;
  let cursor = 0;
  return glyphs.map(glyph => {
    const reading = isHanzi(glyph) ? syllables[cursor++] : "";
    return { glyph, reading, tone: detectPinyinTone(reading) };
  });
}
