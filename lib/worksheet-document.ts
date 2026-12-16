import { buildCustomWorksheet, buildWorksheet, worksheetPages } from "./character-worksheet";
import type { ChineseLesson } from "./chinese-course-types";
import { worksheetArtwork } from "./worksheet-artwork";
import type { WorksheetRequest } from "./worksheet-request";

type FindLesson = (slug: string) => Promise<ChineseLesson | undefined>;

/** The same pages, options and validated lesson data feed the native preview
 * and both clients' downloads. No account data forms part of a document. */
export async function readWorksheetDocument({ source, pinyin, art }: WorksheetRequest, findLesson: FindLesson) {
  let pages;
  if (source.kind === "lesson") {
    const {lesson} = source;
    const sheet = await buildWorksheet(lesson, await findLesson(lesson.lesson));
    if (!sheet) return {status:"stale"} as const;
    pages = [ pinyin ? sheet : { ...sheet, rows:sheet.rows.map(row=>({...row,pinyin:""})) } ];
  } else {
    const { sheet, unsupported: characters } = await buildCustomWorksheet(source.characters,pinyin);
    if (!sheet) return {status:"unsupported",characters} as const;
    pages = worksheetPages(sheet);
  }
  const artwork = art ? await worksheetArtwork().catch(()=>undefined) : undefined;
  if (art && !artwork) return {status:"art-unavailable"} as const;
  return {status:"ready",pages,artwork} as const;
}
