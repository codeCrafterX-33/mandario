import { strict as assert } from "node:assert";
import { test } from "node:test";
import { parseWorksheetCharacters, worksheetHref } from "../lib/worksheet-input";
import { buildCustomWorksheet, renderWorksheet, worksheetPages } from "../lib/character-worksheet";
import { worksheetPdf } from "../lib/character-worksheet-pdf";

test("custom worksheets preserve exact glyphs, repeats, and whitespace-separated order", async () => {
  assert.deepEqual(parseWorksheetCharacters("国 國\n國\t你").characters, ["国","國","國","你"]);
  for (const wrong of [[], "", " \n", "abc", "國、国", "國a", "國\uFE0F", "一".repeat(13), " ".repeat(1025)]) {
    assert.equal(parseWorksheetCharacters(wrong).characters, null);
  }
  assert.match(worksheetHref({characters:"国國",size:"letter",pinyin:true,page:2}), /^\/learn\/characters\/worksheet\?characters=.*&size=letter&pinyin=1&page=2$/);
  assert.equal(worksheetHref({characters: "../bad"}), "/learn/characters/worksheet");
  const {sheet, unsupported} = await buildCustomWorksheet(["国","國","國","你","行"], true);
  assert.ok(sheet);
  assert.deepEqual(unsupported, []);
  assert.deepEqual(sheet.rows.map(r=>r.id), ["国","國","國","你","行"]);
  assert.deepEqual(sheet.rows.map(r=>r.traditional), [false,true,true,false,false]);
  assert.deepEqual(sheet.rows.slice(0,3).map(r=>r.strokes.length), [8,11,11]);
  assert.equal(sheet.rows[3].pinyin,"nǐ");
  assert.equal(sheet.rows[4].pinyin,"");
  assert.equal((await buildCustomWorksheet(["国","𰻞","𰻞"],false)).sheet,null);
  assert.deepEqual((await buildCustomWorksheet(["国","𰻞","𰻞"],false)).unsupported,["𰻞"]);
  assert.equal((await buildCustomWorksheet(["../../etc/passwd"],false)).sheet,null);
  assert.equal((await buildCustomWorksheet(Array(13).fill("国"),false)).sheet,null);
});

test("custom pages keep all glyphs and a valid, correctly sized print artifact", async () => {
  const glyphs = [..."国國國你我一二三十五六學"];
  const {sheet} = await buildCustomWorksheet(glyphs, false);
  assert.ok(sheet);
  assert.ok(sheet.rows.every(r=>!r.pinyin));
  const sheets = worksheetPages(sheet);
  assert.ok(sheets.length > 1);
  assert.deepEqual(sheets.flatMap(s=>s.rows.map(r=>r.id)),glyphs);
  const pages = sheets.map(s=>renderWorksheet(s,"letter","https://example.test"));
  assert.ok(pages.every(page => page.svg.includes("Open Character Lab")));
  assert.equal(pages[0].url,"https://example.test/learn/characters");
  const file = (await worksheetPdf(pages)).toString("latin1");
  assert.ok(file.startsWith("%PDF-1.4"));
  assert.match(file, new RegExp("/Count " + pages.length + "\\b"));
  assert.equal((file.match(/\/MediaBox \[0 0 612 792\]/g) ?? []).length, pages.length);
  assert.equal((file.match(/\/URI \(https:\/\/example.test\/learn\/characters\)/g) ?? []).length, pages.length);
  const xref = Number(/startxref\n(\d+)\n%%EOF/.exec(file)?.[1]);
  assert.ok(file.slice(xref).startsWith("xref"));
  for (const [,offset] of file.slice(xref).matchAll(/(\d{10}) 00000 n/g)) assert.match(file.slice(Number(offset),Number(offset)+16),/^\d+ 0 obj/);
});
