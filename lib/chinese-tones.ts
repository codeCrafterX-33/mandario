import { pinyin as pinyinPro } from "pinyin-pro";
import { pinyinSegments, type RubySegment } from "./pinyin-segments";
export type { RubySegment } from "./pinyin-segments";
export { checkPinyinTyping, detectPinyinTone, splitPinyinTokens, type MandarinTone, type PinyinRenderToken } from "./pinyin-typing";

export const PINYIN_PREF_KEY = "mandario:show-pinyin:v1";

export { segmentDialogueTokens, type DialogueToken } from "./dialogue-words";

export const SAVED_WORDS_KEY = "mandario:saved-words:v1";
export function savedWordsStorageKey(userId?: string | null) {
  return `${SAVED_WORDS_KEY}:${userId ?? "anon"}`;
}

export type SavedWordEntry = {
  hanzi: string;
  pinyin: string;
  meaning: string;
};

export function readSavedWords(raw: string | null): SavedWordEntry[] {
  try {
    const parsed: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedWordEntry =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as SavedWordEntry).hanzi === "string" &&
        typeof (item as SavedWordEntry).pinyin === "string" &&
        typeof (item as SavedWordEntry).meaning === "string",
    );
  } catch {
    return [];
  }
}

export function toggleSavedWord(
  list: SavedWordEntry[],
  word: SavedWordEntry,
): SavedWordEntry[] {
  if (list.some((item) => item.hanzi === word.hanzi)) {
    return list.filter((item) => item.hanzi !== word.hanzi);
  }
  return [...list, word];
}

export function annotateChineseWithPinyin(text: string, authoredPinyin?: string): RubySegment[] {
  return pinyinSegments(pinyinPro(text, { type: "all" }), authoredPinyin);
}
