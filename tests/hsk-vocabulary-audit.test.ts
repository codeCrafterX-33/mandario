import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
// @ts-expect-error This read-only CLI module is intentionally plain ESM.
import { auditCatalog } from "../scripts/audit-hsk-vocabulary.mjs";
const summary = JSON.parse(readFileSync("docs/hsk-vocabulary-audit/summary.json", "utf8"));
test("physical PDF roster and baseline heading counts are reproducible without a service or publisher text", () => {
  for (const [i, row] of auditCatalog([]).entries()) {
    const before = summary.levels[i];
    assert.equal(row.pdfRows, before.scopeRows);
    assert.equal(row.pdfHeadings, before.scopeHeadings);
    // A changing curriculum is not required to stay incomplete; never silently
    // lose a verified heading from the audited baseline.
    assert.ok(row.pdfTaught >= before.sameTaught);
    assert.ok(row.checklistTaught >= before.checklistSame);
  }
  assert.equal(auditCatalog([]).map((l: { pdfRows: number }) => l.pdfRows).reduce((a: number,b: number) => a+b), 4259);
});
test("a real supplemental word increases the PDF and checklist catalog, not taught lesson coverage", () => {
  const sample = { hskLevel: 5, hanzi: "锅", pinyin: "guō" };
  const before = auditCatalog([]), after = auditCatalog([sample]);
  assert.equal(after[4].pdfTaught, before[4].pdfTaught);
  assert.equal(after[4].pdfAvailableStatic, before[4].pdfAvailableStatic + 1);
  assert.equal(after[4].checklistAvailableStatic, before[4].checklistAvailableStatic + 1);
  for (const i of [0,1,2,3,5]) assert.deepEqual(after[i], before[i]);
});
