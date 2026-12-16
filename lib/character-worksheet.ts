import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { drillHref, resolveDrill, type DrillParams, type DrillPrompt } from "./character-drill";
import { pinyin as pronounce } from "pinyin-pro";
import { characterLabCatalogue } from "./character-lab-corpus";
import { exportStrokeSource, readWorksheetModel } from "./character-stroke-models";
import { worksheetCharacterLimit, worksheetGenerationDay, worksheetHanzi, worksheetHref, type PaperSize } from "./worksheet-input";
import { normalizeStrokes } from "./character-practice-pad";
import type { ChineseLesson } from "./chinese-course-types";
import { lessonCharacterDrills } from "./lesson-character-drills";

type WorksheetRow = DrillPrompt & { strokes: readonly string[]; traditional?: boolean };
type Worksheet = {
  title: string;
  lesson?: string;
  returnPath: string;
  selection?: { characters: readonly string[]; pinyin: boolean };
  rows: WorksheetRow[];
};
type WorksheetPage = Worksheet & { page?: number; totalPages?: number };
export { worksheetSize, type PaperSize } from "./worksheet-input";

async function worksheetStrokes(hanzi: string) {
  // Only a registered code point enters a filename. Never fetch an arbitrary URL.
  const filename = hanzi.codePointAt(0)!.toString(16) + ".json";
  const raw = await readFile(join(process.cwd(), "public/character-lab/strokes", filename), "utf8");
  const data = normalizeStrokes(JSON.parse(raw));
  if (!data) throw new Error("Invalid worksheet strokes");
  return data.strokes;
}

const catalogue = new Map(characterLabCatalogue.map(row => [row.hanzi, row]));

function worksheetReading(hanzi: string, authored: string) {
  // With no word context, don't assert one reading for a polyphonic character.
  const readings = pronounce(hanzi, { multiple: true, type: "array" });
  const reading = authored.trim().toLowerCase().normalize("NFC");
  return readings.length === 1 && readings[0] === reading ? authored : "";
}

/** Exact script and ordered repetitions are part of the learner's worksheet.
 * Do not silently substitute or drop a glyph when data is unavailable. */
export async function buildCustomWorksheet(characters: readonly string[], includePinyin: boolean): Promise<{sheet: Worksheet | null; unsupported: string[]}> {
  if (!characters.length || characters.length > worksheetCharacterLimit || !characters.every(char => worksheetHanzi.test(char))) {
    return { sheet: null, unsupported: [] };
  }
  const unique = [...new Set(characters)];
  const unsupported = unique.filter(hanzi => !exportStrokeSource(hanzi));
  if (unsupported.length) return { sheet: null, unsupported };

  const hydrated = await Promise.all(unique.map(async hanzi => {
    const entry = catalogue.get(hanzi);
    // Prefer the reviewed traditional asset for its exact code point.
    const traditional = exportStrokeSource(hanzi) === "traditional";
    const model = await readWorksheetModel(hanzi);
    if (!model) throw new Error("Missing worksheet stroke model");
    return [hanzi, {
      id: hanzi, traditional, meaning: "",
      pinyin: includePinyin && entry ? worksheetReading(hanzi, entry.pinyin) : "",
      strokes: model.strokes,
    }] as const;
  }));
  const rows = new Map(hydrated);
  return { unsupported, sheet: {
    title: "Handwriting practice",
    returnPath: "/learn/characters",
    selection: { characters, pinyin: includePinyin },
    rows: characters.map(hanzi => rows.get(hanzi)!),
  }};
}

export function worksheetPages(sheet: Worksheet): WorksheetPage[] {
  const count = Math.ceil(sheet.rows.length / 4);
  // Spread the practice over the minimum number of pages without leaving
  // one short, mostly blank final sheet.
  return Array.from({length: count}, (_, index) => ({
    ...sheet, page: index + 1, totalPages: count,
    rows: sheet.rows.slice(Math.floor(index * sheet.rows.length / count), Math.floor((index + 1) * sheet.rows.length / count)),
  }));
}

/** A stale lesson or missing model must not silently shorten or change a set. */
export async function buildWorksheet(params: DrillParams, lesson: ChineseLesson | undefined): Promise<Worksheet | null> {
  const drill = lesson && resolveDrill(params, lesson, lessonCharacterDrills(lesson));
  if (!drill) return null;
  const rows: WorksheetRow[] = [];
  for (const prompt of drill.prompts) {
    rows.push({ ...prompt, strokes: await worksheetStrokes(prompt.id) });
  }
  return { title: drill.title, lesson: drill.params.lesson, returnPath: drillHref(drill.params), rows };
}

const escapeXml = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");

let logoData: string | undefined;

function worksheetLogo() {
  // Embed the same transparent wordmark the web and mobile apps use. External
  // image URLs are unavailable when rendering an SVG preview or PDF offline.
  return logoData ??= "data:image/png;base64," +
    readFileSync(join(process.cwd(), "public/images/mandario/mandario-logo.png")).toString("base64");
}

// The Character Lab paper palette, on white so a worksheet doesn't drain colour ink.
const ink = "#292720", jade = "#244e41", seal = "#963e2a", muted = "#615e53";
const text = (x:number, y:number, size:number, value:string, colour=ink, attributes="") =>
  `<text x="${x}" y="${y}" fill="${colour}" font-size="${size}" ${attributes}>${escapeXml(value)}</text>`;

function modelRow(row: WorksheetRow, index: number, x: number, y: number, width: number, height: number) {
  const { strokes, pinyin } = row;
  const prefix = "r" + index;
  const gutter = 78;
  const step = Math.min(38, (width-gutter) / strokes.length);
  // Four targets leave room for two rows if the boxes are a little smaller.
  const columns = height >= 150 && height < 175 ? Math.ceil(2 * (width - gutter) / (height - 59)) : 8;
  const box = (width-gutter) / columns;
  const lines = Math.max(1, Math.floor((height - 59) / box));
  const gridTop = (height - box * lines + 42) / 2;
  const glyph = (id:string, left:number, top:number, side:number, fill:string) => {
    // Same 1024-unit view box and upward y-axis as the writing pad.
    const scale = side * .9 / 1024;
    return `<use xlink:href="#${id}" fill="${fill}" transform="translate(${left+side*.05} ${top+side*.05+900*scale}) scale(${scale} -${scale})"/>`;
  };
  const definitions = strokes.map((path, i) => `<path id="${prefix}s${i}" d="${escapeXml(path)}"/>`).join("");
  const assembled = strokes.map((_,i)=> `<use xlink:href="#${prefix}s${i}"/>`).join("");
  const steps = strokes.map((_,i)=>{
    const left = gutter + step*i;
    const side = Math.min(32,step);
    const top = 15 + (32-side)/2;
    const preceding = strokes.slice(0,i).map((_,j)=>glyph(prefix+"s"+j,left,top,side,"#8a8778")).join("");
    return `<g data-step="${i+1}">${text(left+side/2,13,8.5,String(i+1),muted,'text-anchor="middle"')}
      ${preceding}${glyph(prefix+"s"+i,left,top,side,seal)}</g>`;
  }).join("");
  const cells = Array.from({length:lines*columns},(_,i)=>{
    const trace = i < 2;
    const col = i%columns;
    return `<g ${trace ? "data-trace" : "data-recall"}="${i}" transform="translate(${gutter+col*box} ${gridTop+Math.floor(i/columns)*box})">
      <rect width="${box}" height="${box}" fill="none" stroke="#8a8778" stroke-width=".7"/>
      <path d="M0 ${box/2}H${box} M${box/2} 0V${box}" stroke="#b9b5ac" stroke-width=".45" stroke-dasharray="2 2"/>
      ${trace ? glyph(prefix,0,0,box,i===0?"#a9a69e":"#c4c1ba") : ""}
    </g>`;
  }).join("");
  return `<g transform="translate(${x} ${y})">
    <defs>${definitions}<g id="${prefix}">${assembled}</g></defs>
    <path d="M0 0H${width}" stroke="#d8d0c2" stroke-width=".8"/>
    ${pinyin ? text(0,21,Math.min(14,113/pinyin.length),pinyin,jade,'font-weight="bold"') : ""}
    ${text(0,pinyin ? 36 : 23,9,strokes.length+(strokes.length===1?" stroke":" strokes"),muted)}
    ${glyph(prefix,0,gridTop,box,ink)}
    ${steps}${cells}
  </g>`;
}

/** One source for the responsive preview and PDF. Coordinates are in PDF points. */
export function renderWorksheet(sheet: WorksheetPage, size: PaperSize, appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000", artwork?: string, day?: string) {
  const [width,height] = size==="a4" ? [595.28,841.89] : [612,792];
  const margin = 34, inner = width - margin*2;
  const origin = new URL(appUrl);
  if (!["https:","http:"].includes(origin.protocol)) throw new Error("Invalid site URL");
  const url = new URL(sheet.returnPath,origin.origin).href;
  const relatedPath = sheet.lesson ? "/learn/" + sheet.lesson : worksheetHref({
    ...sheet.selection,
    art: Boolean(artwork),
    size,
  });
  const lessonUrl = new URL(relatedPath,origin.origin).href;
  const lessonLabel = origin.host + relatedPath.split("?")[0];
  const licenseUrl = new URL("/character-lab/strokes/NOTICE.txt",origin.origin).href;
  const rowHeight = (height-172)/sheet.rows.length;
  const rows = sheet.rows.map((row,i)=>modelRow(row,i,margin,100+i*rowHeight,inner,rowHeight)).join("");
  const generated = new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"})
    .format(new Date(worksheetGenerationDay(day)+"T00:00:00Z"));
  const title = sheet.title.length > 58 ? sheet.title.slice(0,57)+"…" : sheet.title;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="sans-serif">
    <rect width="${width}" height="${height}" fill="white"/>
    ${artwork ? `<defs><linearGradient id="art-wash" x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox">
      <stop offset=".65" stop-color="white" stop-opacity="0"/><stop offset="1" stop-color="white"/>
    </linearGradient></defs>
    <image x="0" y="0" width="${width}" height="100" opacity=".25" preserveAspectRatio="xMidYMid slice" xlink:href="${escapeXml(artwork)}"/>
    <rect width="${width}" height="100" fill="url(#art-wash)"/>` : ""}
    <image x="${margin}" y="20" width="112" height="23.9" xlink:href="${worksheetLogo()}" aria-label="Mandario wordmark"/>
    ${text(margin+127,37,10,"Character Lab",muted)}
    ${text(width-margin,22,8.5,generated,muted,'text-anchor="end"')}
    ${text(width-168,37,10,"Date",muted)}
    <path d="M${width-140} 39H${width-margin}" stroke="${muted}" stroke-width=".6"/>
    ${text(margin,65,Math.min(21,720/title.length),title,ink,'font-family="serif"')}
    ${text(margin,86,10,"Follow the numbered strokes. Trace twice, then cover the examples and write from memory.",muted)}
    ${rows}
    <path d="M${margin} ${height-72}h${inner}" stroke="${jade}" stroke-width="1"/>
    ${text(margin,height-54,10,sheet.lesson ? "Open this drill online" : "Open Character Lab",jade,'font-weight="bold" text-decoration="underline"')}
    ${text(width-margin,height-54,Math.min(9,660/lessonLabel.length),lessonLabel,muted,'text-anchor="end"')}
    ${text(margin,height-34,8,"Stroke models: Hanzi Writer Data / Make Me a Hanzi. © 1999 Arphic Technology Co., Ltd. • Arphic Public License",muted)}
    ${(sheet.totalPages ?? 1) > 1 ? text(width-margin,height-34,8,`${sheet.page} / ${sheet.totalPages}`,muted,'text-anchor="end"') : ""}
  </svg>`;
  return { width, height, svg, url, lessonUrl, licenseUrl };
}
