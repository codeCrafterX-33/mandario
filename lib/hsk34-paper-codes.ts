export const HSK34_PAPER_CODES = [
  "H30000", "H31001", "H31002", "H31003", "H31004", "H31005", "H31006", "H31007", "H31008", "H31009", "H31110", "H31111", "H31218", "H31219", "H31220", "H31221", "H31327", "H31328", "H31329", "H31330", "H31332", "H31333", "H31553B", "H31553C", "H31553D",
  "H40000", "H41001", "H41002", "H41003", "H41004", "H41005", "H41006", "H41007", "H41008", "H41009", "H41111", "H41218", "H41219", "H41220", "H41221", "H41327", "H41328", "H41329", "H41330", "H41332", "H41333", "H41553B", "H41553C", "H41553D",
] as const;

export type Hsk34PaperCode = typeof HSK34_PAPER_CODES[number];
export function hsk34PaperSlug(code: Hsk34PaperCode) {
  return `hsk-${code[1]}-${code.toLowerCase()}`;
}
