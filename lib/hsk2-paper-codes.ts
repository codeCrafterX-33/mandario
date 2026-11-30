export const HSK2_PAPER_CODES = [
  "SAMPLE-HSK2",
  "H20901",
  "H20902",
  "H21003",
  "H21004",
  "H21005",
  "H21006",
  "H21007",
  "H21008",
  "H21009",
  "H21112",
  "H21113",
  "H21220",
  "H21221",
  "H21222",
  "H21223",
  "H21329",
  "H21330",
  "H21331",
  "H21332",
  "H21333",
  "H21335",
  "H21555B",
  "H21555D",
] as const;

export type Hsk2PaperCode = (typeof HSK2_PAPER_CODES)[number];

export function hsk2PaperSlug(code: Hsk2PaperCode) {
  return `hsk-2-${code.toLowerCase()}`;
}
