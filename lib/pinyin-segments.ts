import { detectPinyinTone, splitConcatenatedPinyinToken, splitPinyinTokens, type MandarinTone } from "./pinyin-typing";

export type RubySegment = {
  char: string;
  pinyin: string | null;
  tone: MandarinTone | null;
};

const STANDALONE_PARTICLE_OVERRIDES: Record<string, { pinyin: string; tone: MandarinTone }> = {
  了: { pinyin: "le", tone: 5 },
  的: { pinyin: "de", tone: 5 },
  呢: { pinyin: "ne", tone: 5 },
  吗: { pinyin: "ma", tone: 5 },
  吧: { pinyin: "ba", tone: 5 },
};

const ERHUA_PRECEDERS = new Set([
  "点", "哪", "这", "那", "会", "玩", "块", "事", "花", "画",
  "边", "空", "馆", "味", "劲", "头", "伴", "天", "半", "弯", "阵",
]);
const ER_COMPOUND_FOLLOWERS = new Set(["子", "童", "女", "科", "化", "歌", "媳"]);

function isErhuaSuffix(entries: { origin: string; isZh: boolean }[], idx: number): boolean {
  const entry = entries[idx];
  if (!entry?.isZh || entry.origin !== "儿") return false;
  const prev = entries[idx - 1];
  const next = entries[idx + 1];
  if (!prev?.isZh || !ERHUA_PRECEDERS.has(prev.origin)) return false;
  if (next?.isZh && ER_COMPOUND_FOLLOWERS.has(next.origin)) return false;
  return true;
}

// Web and native supply their own dictionary instance; keep annotation rules shared.
export function pinyinSegments(
  entries: { origin: string; isZh: boolean; pinyin: string; num: number }[],
  authoredPinyin?: string,
): RubySegment[] {
  const zhCount = entries.filter(entry => entry.isZh).length;
  let syllables = authoredPinyin
    ? splitPinyinTokens(authoredPinyin)
        .filter(token => token.tone !== null)
        .flatMap(token => splitConcatenatedPinyinToken(token.text))
    : [];
  if (syllables.length > 0 && syllables.length < zhCount) {
    const expanded = syllables.flatMap(syl =>
      /^[A-Za-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+r$/i.test(syl) && !/^[eēéěè]r$/i.test(syl)
        ? [syl.slice(0, -1), "r"]
        : [syl],
    );
    if (expanded.length === zhCount) {
      syllables = expanded;
    }
  }
  const aligned = syllables.length > 0 && syllables.length === zhCount;
  let syllableIndex = 0;
  return entries.map((entry, idx) => {
    if (entry.isZh && entry.pinyin) {
      if (aligned) {
        const pinyin = syllables[syllableIndex++];
        return { char: entry.origin, pinyin, tone: detectPinyinTone(pinyin) };
      }
      if (isErhuaSuffix(entries, idx)) {
        return { char: entry.origin, pinyin: "r", tone: 5 };
      }
      const isIsolated = !entries[idx - 1]?.isZh && !entries[idx + 1]?.isZh;
      const override = isIsolated ? STANDALONE_PARTICLE_OVERRIDES[entry.origin] : undefined;
      if (override) {
        return {
          char: entry.origin,
          pinyin: override.pinyin,
          tone: override.tone,
        };
      }
      const toneNum = entry.num >= 1 && entry.num <= 4 ? (entry.num as MandarinTone) : 5;
      return {
        char: entry.origin,
        pinyin: entry.pinyin,
        tone: toneNum,
      };
    }
    return {
      char: entry.origin,
      pinyin: null,
      tone: null,
    };
  });
}
