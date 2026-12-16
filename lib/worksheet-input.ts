/** Shared by the web and native Character Lab. The URL carries only the
 * requested practice characters and paper settings. */
export const worksheetPath = "/learn/characters/worksheet";
export const worksheetCharacterLimit = 12;
export const worksheetTextLimit = 256;
export type PaperSize = "a4" | "letter";
export const worksheetSize = (size: unknown): PaperSize => size === "letter" ? "letter" : "a4";
export const worksheetHanzi = /^\p{Script=Han}$/u;

export function parseWorksheetCharacters(value: unknown): {
  text: string;
  characters: string[] | null;
  error?: "empty" | "invalid" | "limit";
} {
  if (typeof value !== "string") return { text: "", characters: null, error: value === undefined ? "empty" : "invalid" };
  if (value.length > worksheetTextLimit) return { text: value.slice(0, worksheetTextLimit), characters: null, error: "limit" };
  const characters = Array.from(value.replace(/\s/g, ""));
  if (!characters.length) return { text: value, characters: null, error: "empty" };
  if (!characters.every(char => worksheetHanzi.test(char))) return { text: value, characters: null, error: "invalid" };
  if (characters.length > worksheetCharacterLimit) return { text: value, characters: null, error: "limit" };
  return { text: value, characters };
}

/** Preselects exact forms without sorting or deduplicating. */
export function worksheetHref(options: {
  characters?: string | readonly string[];
  size?: PaperSize;
  pinyin?: boolean;
  art?: boolean;
  day?: string;
  page?: number;
  pdf?: boolean;
} = {}): string {
  const { size, pinyin, art, day, page, pdf } = options;
  const value = typeof options.characters === "string" ? options.characters : options.characters?.join("");
  const form = parseWorksheetCharacters(value);
  if (!form.characters) return worksheetPath;
  const query = new URLSearchParams({ characters: form.characters.join("") });
  if (size === "letter") query.set("size", "letter");
  if (pinyin) query.set("pinyin", "1");
  if (art) query.set("art", "1");
  if (day) query.set("day",worksheetGenerationDay(day));
  if (!pdf && page && Number.isInteger(page) && page > 1) query.set("page", String(page));
  return worksheetPath + (pdf ? "/pdf" : "") + "?" + query.toString();
}

export const worksheetSearchLimit = 48;

/** Offer findings without rewriting pasted text, reordering, or replacing
 * another entry. Text remains directly editable for removing repeats. */
export function appendWorksheetCharacters(text: string, additions: string): string | null {
  if (!parseWorksheetCharacters(additions).characters) return null;
  const updated = text + additions;
  return parseWorksheetCharacters(updated).characters ? updated : null;
}

export type WorksheetPreviewRequest = {
  characters: readonly string[];
  size: PaperSize;
  pinyin: boolean;
  art: boolean;
  day?: string;
  page: number;
};
export const worksheetPage = (value: unknown) => typeof value === "string" && /^[1-3]$/.test(value) ? Number(value) : 1;
export const worksheetPreviewHref = (request: WorksheetPreviewRequest) =>
  worksheetHref(request).replace("/worksheet?", "/worksheet/preview?");

export function worksheetLocalDay(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`;
}

/** Client calendars can be one day ahead or behind UTC. Invalid/stale dates
 * fall back to the server's current day rather than showing invented dates. */
export function worksheetGenerationDay(value: unknown, now = new Date()) {
  const utc = now.toISOString().slice(0,10);
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return utc;
  const requested = new Date(value+"T00:00:00Z");
  if (!Number.isFinite(requested.valueOf()) || requested.toISOString().slice(0,10)!==value) return utc;
  return Math.abs(requested.valueOf()-Date.parse(utc+"T00:00:00Z")) <= 86_400_000 ? value : utc;
}

/** Keep GIFs in worksheet order, including repeated and traditional forms. */
export const strokeGifPath = "/learn/characters/gif";
export const strokeGifLimit = 6;
export const strokeGifSpeeds: readonly string[] = ["0.5", "0.75", "1", "1.25", "1.5", "1.75", "2"];
export function strokeGifGroups(characters: readonly string[]) {
  return Array.from({ length: Math.ceil(characters.length / strokeGifLimit) }, (_, i) =>
    characters.slice(i * strokeGifLimit, (i + 1) * strokeGifLimit).join(""));
}

export function strokeGifHref(value: unknown) {
  const { characters } = parseWorksheetCharacters(value);
  return characters ? strokeGifPath + "?" + new URLSearchParams({ characters: characters.join("") }) : strokeGifPath;
}
