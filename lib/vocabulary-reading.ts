/** Keep lexical tones and ü; discard only casing and typographic separators. */
export function normalizeVocabularyReading(pinyin: string): string {
  return pinyin.trim().normalize("NFC").toLowerCase()
    // Preserve the standard syllable boundary before a/o/e: xi'an is not xian.
    .replace(/[\s'’\u02bc-]+(?=[aāáǎàoōóǒòeēéěèê])/gu, "'")
    .replace(/[\s’\u02bc-]+|'(?![aāáǎàoōóǒòeēéěèê])/gu, "");
}

export function isSupplementalVocabularyId(id?: string): boolean {
  return id?.startsWith("supplemental:hsk:") ?? false;
}

export function vocabularyReadingKey(hanzi: string, pinyin: string): string {
  return `${hanzi.trim().normalize("NFC")}:\0${normalizeVocabularyReading(pinyin)}`;
}
