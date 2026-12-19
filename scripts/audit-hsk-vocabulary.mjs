/**
 * Repeat the catalog part of the HSK PDF audit from the reviewed printed
 * headword evidence. No network, database, credential or publisher text.
 * Use --json for machine-readable before/after catalog counts.
 */
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const root = resolve(import.meta.dirname, "..");
const json = path => JSON.parse(readFileSync(resolve(root, path), "utf8"));
const normal = word => word.normalize("NFC").trim().replace(/[⋯…]+|\.{3,}/gu, "…").replace(/。$/u, "");
const tone = reading => reading.normalize("NFC").toLowerCase().replace(/[\s'’·.\-…]+/gu, "");
function rows(file) {
  const [header, ...lines] = readFileSync(resolve(root, file), "utf8").trimEnd().split(/\r?\n/);
  const cols = header.split("\t");
  return lines.map(s => Object.fromEntries(s.split("\t").map((value, i) => [cols[i], value])));
}
function add(map, hanzi, pinyin) {
  const h = normal(hanzi);
  if (!map.has(h)) map.set(h, new Set());
  map.get(h).add(tone(pinyin));
}
function checklist(level) {
  if (level > 1) return json(`content/course/hsk-${level}/official-vocabulary.json`);
  const fixture = readFileSync(resolve(root, "tests/hsk-course.test.ts"), "utf8")
    .match(/const officialHsk1Words = (\[[\s\S]*?\]);/);
  if (!fixture) throw new Error("HSK1 reference fixture not found; revisit source provenance");
  return JSON.parse(fixture[1].replace(/,\s*\]/g, "]"));
}
export function auditCatalog(supplemental = json("content/course/supplemental-vocabulary.json")) {
  const source = rows("docs/hsk-vocabulary-audit/pdf-headwords.tsv");
  const byLevel = [];
  for (let level = 1; level <= 6; level++) {
    const dir = `content/course/hsk-${level}/lessons`, taught = new Map();
    for (const name of readdirSync(resolve(root, dir)).filter(n => /^lesson-\d+\.json$/.test(n))) {
      for (const w of json(`${dir}/${name}`).words) add(taught, w.hanzi, w.pinyin);
    }
    const available = new Map([...taught].map(([h, p]) => [h, new Set(p)]));
    for (const w of supplemental.filter(w => w.hskLevel === level)) add(available, w.hanzi, w.pinyin);
    const printed = source.filter(r => Number(r.level) === level), distinct = new Map();
    for (const row of printed) {
      const forms = row.forms.split(" | ").map(normal);
      if (!forms.length || forms.some(f => !f)) throw new Error(`Bad source row ${level}:${row.row}`);
      distinct.set(row.pdfHeading, forms);
    }
    const headings = [...distinct.values()], ck = [...new Set(checklist(level).map(normal))];
    const count = (list, map) => list.filter(forms => forms.every(h => map.has(h))).length;
    byLevel.push({level, pdfRows:printed.length, pdfHeadings:distinct.size,
      pdfTaught:count(headings,taught), pdfAvailableStatic:count(headings,available),
      checklistHeadings:ck.length, checklistTaught:ck.filter(h=>taught.has(h)).length,
      checklistAvailableStatic:ck.filter(h=>available.has(h)).length,
      supplemental: supplemental.filter(w => w.hskLevel === level).length});
  }
  return byLevel;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = auditCatalog();
  if (process.argv.includes("--json")) console.log(JSON.stringify(result, null, 2));
  else console.table(result);
}
