export const HSK56_PAPER_CODES = ["H50000", "H51001", "H51002", "H51003", "H51004", "H51005", "H51007", "H51009", "H51110", "H51111", "H51218", "H51219", "H51220", "H51327", "H51328", "H51329", "H51330", "H61000", "H61001", "H61002", "H61003", "H61004", "H61005", "H61006", "H61007", "H61008", "H61009", "H61110", "H61111", "H61218", "H61219", "H61220", "H61221", "H61327", "H61328", "H61329", "H61330"] as const;
export type Hsk56PaperCode = typeof HSK56_PAPER_CODES[number];
export function hsk56PaperSlug(code: Hsk56PaperCode) { return `hsk-${code[1]}-${code.toLowerCase()}`; }
