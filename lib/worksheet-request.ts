import { parseDrill, type DrillParams } from "./character-drill";
import { parseWorksheetCharacters, worksheetPage, worksheetSize, type PaperSize } from "./worksheet-input";

export type WorksheetSource = { kind: "lesson"; lesson: DrillParams } | { kind: "custom"; characters: readonly string[] };
export type WorksheetRequest = {
  source: WorksheetSource;
  size: PaperSize;
  pinyin: boolean;
  art: boolean;
  day?: string;
  page: number;
};

export const worksheetApiPath = "/api/mobile/characters/worksheet";

export function parseWorksheetRequest(query: URLSearchParams): WorksheetRequest | null {
  const read = (key: string) => {
    const values = query.getAll(key);
    return values.length === 1 ? values[0] : undefined;
  };
  const paper = {size: worksheetSize(read("size")), art: read("art") === "1", day: read("day"), page: worksheetPage(read("page"))};
  if (query.has("lesson") || query.has("drill")) {
    const drill = parseDrill({lesson:read("lesson"),drill:read("drill")});
    if (!drill || query.has("characters")) return null;
    return { ...paper, source:{kind:"lesson",lesson:drill}, pinyin:read("pinyin") !== "0" };
  }
  const { characters } = parseWorksheetCharacters(read("characters"));
  return characters ? { ...paper, source:{kind:"custom",characters}, pinyin:read("pinyin") === "1" } : null;
}

export function worksheetApiHref(action: "preview"|"pdf", request: WorksheetRequest) {
  const {source, size, pinyin, art, page, day} = request;
  const query = new URLSearchParams(
    source.kind === "lesson" ? {lesson:source.lesson.lesson,drill:source.lesson.drill} : {characters:source.characters.join("")},
  );
  if (size === "letter") query.set("size","letter");
  if (pinyin !== (source.kind === "lesson")) query.set("pinyin",pinyin ? "1" : "0");
  if (art) query.set("art","1");
  if (day) query.set("day",day);
  if (action === "preview" && page > 1) query.set("page",String(page));
  return worksheetApiPath + "/" + action + "?" + query.toString();
}

export type NativeWorksheetReady = {
  status: "ready";
  source: WorksheetSource["kind"];
  title: string;
  page: number;
  pages: number;
  image: string;
  width: number;
  height: number;
  rows: { hanzi: string; pinyin: string; traditional: boolean }[];
};
