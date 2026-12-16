type SearchableCharacter = {
  hanzi: string;
  pinyin: string;
  meaning: string;
  radical?: string;
  strokeCount: number;
};

const normalize = (text: string) => text.toLowerCase().normalize("NFD")
  .replace(/u\u0308/g, "v").replace(/\p{M}/gu, "").trim();
const pinyinKey = (text: string) => normalize(text).replace(/u:/g, "v").replace(/[\s'’-]/g, "");

function rank(entry: SearchableCharacter, term: string, reading: string) {
  if (!term || entry.hanzi === term) return 0;
  const pinyin = pinyinKey(entry.pinyin);
  if (reading && pinyin === reading) return 1;
  if (reading && pinyin.startsWith(reading)) return 2;
  const meaning = normalize(entry.meaning);
  if (meaning === term) return 3;
  if ([...meaning.matchAll(/(?:^|[^\p{L}\p{N}])(?=[\p{L}\p{N}])/gu)]
    .some(match => meaning.startsWith(term, match.index + match[0].length))) return 4;
  return Infinity;
}

export function searchCharacterLab<T extends SearchableCharacter>(
  entries: readonly T[], query: string, strokes: string, radical: string, fewestStrokes = false,
): T[] {
  const term = normalize(query);
  const reading = pinyinKey(query);
  return entries.flatMap(entry => {
    if ((strokes && String(entry.strokeCount) !== strokes) || (radical && entry.radical !== radical)) return [];
    const score = rank(entry, term, reading);
    return Number.isFinite(score) ? [{ entry, score }] : [];
  }).sort((a, b) => a.score - b.score || (fewestStrokes ? a.entry.strokeCount - b.entry.strokeCount : 0))
    .map(({ entry }) => entry);
}
