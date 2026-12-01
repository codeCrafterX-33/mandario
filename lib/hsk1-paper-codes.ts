export const HSK1_PAPER_CODES = [
  "SAMPLE-HSK1",
  "H10901", "H10902", "H11003", "H11004", "H11005", "H11006", "H11007",
  "H11008", "H11009", "H11112", "H11113", "H11220", "H11221", "H11222",
  "H11223", "H11224", "H11225", "H11226", "H11329", "H11330", "H11331", "H11332", "H11333", "H11334", "H11335",
  "H11440", "H11555B", "H11555C", "H11555D",
] as const;

export type Hsk1PaperCode = (typeof HSK1_PAPER_CODES)[number];

export function hsk1PaperSlug(code: Hsk1PaperCode) {
  return `hsk-1-${code.toLowerCase()}`;
}
