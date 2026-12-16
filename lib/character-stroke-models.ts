import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { characterLabCatalogue } from "./character-lab-corpus";
import { normalizeStrokes } from "./character-practice-pad";
import traditionalManifest from "../public/character-lab/traditional/SOURCE.json" with { type: "json" };

const catalogue = new Set(characterLabCatalogue.map(row => row.hanzi));
const traditional = new Set(Object.keys(traditionalManifest.sha256ByOriginalFilename).map(name => name.slice(0, -5)));

export function exportStrokeSource(hanzi: string) {
  return traditional.has(hanzi) ? "traditional" : catalogue.has(hanzi) ? "strokes" : null;
}

/** Exact, locally registered model. Do not substitute one script for another
 * or load a file, URL, or identifier supplied by the caller. */
export async function readWorksheetModel(id: string) {
  const folder = exportStrokeSource(id);
  if (!folder) return null;
  const filename = id.codePointAt(0)!.toString(16) + ".json";
  const raw = await readFile(join(process.cwd(), "public/character-lab", folder, filename), "utf8");
  const data = normalizeStrokes(JSON.parse(raw));
  if (!data) throw new Error("Invalid export stroke model");
  return data;
}
