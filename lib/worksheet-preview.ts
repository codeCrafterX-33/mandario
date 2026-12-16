import { buildCustomWorksheet, renderWorksheet, worksheetPages } from "./character-worksheet";
import { worksheetArtwork } from "./worksheet-artwork";
import type { WorksheetPreviewRequest } from "./worksheet-input";

export type WorksheetPreviewResult =
  | {
      status: "ready";
      page: number;
      pages: number;
      image: string;
      width: number;
      height: number;
      rows: { hanzi: string; pinyin: string; traditional: boolean }[];
    }
  | { status: "unsupported"; characters: string[] }
  | { status: "unavailable" | "art-unavailable" };

/** The initial route and live editor use the same worksheet drawing.
 * This only lays out an SVG; the PDF download does its own final render. */
export async function readWorksheetPreview(request: WorksheetPreviewRequest): Promise<WorksheetPreviewResult> {
  try {
    const result = await buildCustomWorksheet(request.characters, request.pinyin);
    if (result.unsupported.length) return {status:"unsupported", characters:result.unsupported};
    if (!result.sheet) return {status:"unavailable"};
    const pages = worksheetPages(result.sheet);
    const page = pages[request.page-1] ?? pages[0];
    const artwork = request.art ? await worksheetArtwork().catch(()=>undefined) : undefined;
    if (request.art && !artwork) return {status:"art-unavailable"};
    const preview = renderWorksheet(page, request.size, undefined, artwork, request.day);
    return {
      status:"ready", page:page.page!, pages:pages.length,
      image:"data:image/svg+xml;base64,"+Buffer.from(preview.svg).toString("base64"),
      width:Math.round(preview.width), height:Math.round(preview.height),
      rows:page.rows.map(row=>({hanzi:row.id,pinyin:row.pinyin,traditional:!!row.traditional})),
    };
  } catch {
    return {status:"unavailable"};
  }
}
