// Pure pinyin rendering and recall rules used on web and Expo. No dictionaries or platform dependencies.
export type MandarinTone = 1 | 2 | 3 | 4 | 5;
export const PINYIN_PREF_KEY = "mandario:show-pinyin:v1";
export const mandarinToneColors = ["#6b655c", "#bd4938", "#b86b14", "#246e55", "#175a67", "#6b655c"] as const;

const TONE_1_CHARS = new Set(["ā", "ē", "ī", "ō", "ū", "ǖ", "Ā", "Ē", "Ī", "Ō", "Ū", "Ǖ"]);
const TONE_2_CHARS = new Set(["á", "é", "í", "ó", "ú", "ǘ", "Á", "É", "Í", "Ó", "Ú", "Ǘ"]);
const TONE_3_CHARS = new Set(["ǎ", "ě", "ǐ", "ǒ", "ǔ", "ǚ", "Ǎ", "Ě", "Ǐ", "Ǒ", "Ǔ", "Ǚ"]);
const TONE_4_CHARS = new Set(["à", "è", "ì", "ò", "ù", "ǜ", "À", "È", "Ì", "Ò", "Ù", "Ǜ"]);

const DIACRITIC_TO_BASE: Record<string, { base: string; tone: MandarinTone }> = {
  ā: { base: "a", tone: 1 }, á: { base: "a", tone: 2 }, ǎ: { base: "a", tone: 3 }, à: { base: "a", tone: 4 },
  ē: { base: "e", tone: 1 }, é: { base: "e", tone: 2 }, ě: { base: "e", tone: 3 }, è: { base: "e", tone: 4 },
  ī: { base: "i", tone: 1 }, í: { base: "i", tone: 2 }, ǐ: { base: "i", tone: 3 }, ì: { base: "i", tone: 4 },
  ō: { base: "o", tone: 1 }, ó: { base: "o", tone: 2 }, ǒ: { base: "o", tone: 3 }, ò: { base: "o", tone: 4 },
  ū: { base: "u", tone: 1 }, ú: { base: "u", tone: 2 }, ǔ: { base: "u", tone: 3 }, ù: { base: "u", tone: 4 },
  ǖ: { base: "v", tone: 1 }, ǘ: { base: "v", tone: 2 }, ǚ: { base: "v", tone: 3 }, ǜ: { base: "v", tone: 4 },
  ü: { base: "v", tone: 5 },
};

export function detectPinyinTone(syllable: string): MandarinTone {
  for (const ch of syllable) {
    if (TONE_1_CHARS.has(ch)) return 1;
    if (TONE_2_CHARS.has(ch)) return 2;
    if (TONE_3_CHARS.has(ch)) return 3;
    if (TONE_4_CHARS.has(ch)) return 4;
  }
  const numMatch = syllable.match(/([1-5])$/);
  if (numMatch) {
    return Number(numMatch[1]) as MandarinTone;
  }
  return 5;
}

export type PinyinRenderToken = {
  text: string;
  tone: MandarinTone | null;
};

export function splitPinyinTokens(pinyin: string): PinyinRenderToken[] {
  const parts = pinyin.match(/[A-Za-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüĀÁǍÀĒÉĚÈĪÍǏÌŌÓǑÒŪÚǓÙǕǗǙǛÜ]+|[^A-Za-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüĀÁǍÀĒÉĚÈĪÍǏÌŌÓǑÒŪÚǓÙǕǗǙǛÜ]+/g);
  if (!parts) return [{ text: pinyin, tone: null }];
  return parts.map((text) => {
    if (/^[A-Za-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüĀÁǍÀĒÉĚÈĪÍǏÌŌÓǑÒŪÚǓÙǕǗǙǛÜ]+$/.test(text)) {
      return { text, tone: detectPinyinTone(text) };
    }
    return { text, tone: null };
  });
}

function stripToneMarks(text: string): string {
  let out = "";
  for (const ch of text.toLowerCase().replace(/u:/g, "v")) {
    const mapped = DIACRITIC_TO_BASE[ch];
    out += mapped ? mapped.base : ch;
  }
  return out.replace(/[1-5]/g, "").replace(/[^a-z]/g, "");
}

export function splitConcatenatedPinyinToken(token: string): string[] {
  if (/[1-5]$/.test(token)) return [token];
  const parts = token.match(
    /(?:zh|ch|sh|[bpmfdtnlgkhjqxzcsryw])?[aeiouüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+(?:ng|n(?![aeiouüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ])|r(?![aeiouüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]))?/gi,
  );
  return parts && parts.join("") === token ? parts : [token];
}

function toNumberedPinyin(text: string): string {
  const words = text
    .toLowerCase()
    .replace(/u:/g, "v")
    .replace(/ü/g, "v")
    .split(/[^a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ0-9]+/)
    .filter(Boolean)
    .flatMap(splitConcatenatedPinyinToken);

  return words
    .map((token) => {
      if (/[1-5]$/.test(token)) return token;
      let tone: MandarinTone = 5;
      let base = "";
      for (const ch of token) {
        const mapped = DIACRITIC_TO_BASE[ch];
        if (mapped) {
          base += mapped.base;
          if (mapped.tone !== 5) tone = mapped.tone;
        } else {
          base += ch;
        }
      }
      return `${base}${tone}`;
    })
    .join("");
}

export function checkPinyinTyping(
  userInput: string,
  targetPinyin: string,
  acceptedVariants: string[] = [],
): { ok: boolean; exactTones: boolean } {
  const cleanUser = userInput.trim();
  if (!cleanUser) return { ok: false, exactTones: false };

  // Handle slash variants (e.g. "gè / ge") and optional acceptedPinyin sandhi forms.
  const variants = [targetPinyin, ...acceptedVariants]
    .flatMap((v) => v.split("/"))
    .map((v) => v.trim())
    .filter(Boolean);
  const userBase = stripToneMarks(cleanUser);
  const userHasTones =
    /[1-5]/.test(cleanUser) ||
    [...cleanUser].some((ch) => Boolean(DIACRITIC_TO_BASE[ch.toLowerCase()]));
  const userNumbered = toNumberedPinyin(cleanUser);

  let matchedBaseOnly = false;
  let sawBaseMatch = false;

  for (const variant of variants) {
    const targetBase = stripToneMarks(variant);
    if (!targetBase || userBase !== targetBase) continue;
    sawBaseMatch = true;
    const targetNumbered = toNumberedPinyin(variant);
    if (!userHasTones) {
      matchedBaseOnly = true;
      continue;
    }
    if (userNumbered === targetNumbered) {
      return { ok: true, exactTones: true };
    }
  }

  if (matchedBaseOnly) {
    return { ok: true, exactTones: false };
  }
  if (sawBaseMatch) {
    // Same letters, wrong tone numbers/marks
    return { ok: false, exactTones: false };
  }

  return { ok: false, exactTones: false };
}
