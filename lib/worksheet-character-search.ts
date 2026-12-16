import { characterLabCatalogue } from "./character-lab-corpus";
import { searchCharacterLab } from "./character-lab-search";
import { getScriptComparison } from "./character-script-comparison";
import { exportStrokeSource, readWorksheetModel } from "./character-stroke-models";
import { worksheetSearchLimit } from "./worksheet-input";

export type WorksheetSearchResult = {
  hanzi: string;
  pinyin: string;
  meaning: string;
  strokeCount: number;
  traditional: boolean;
};

const catalogue = characterLabCatalogue.map(({hanzi, pinyin, meaning, strokeCount}) =>
  ({hanzi, pinyin, meaning, strokeCount, traditional: false}));
const secondForms = catalogue.flatMap(entry => {
  // Only the same locally reviewed form and reading used by Character Lab.
  const form = getScriptComparison(entry)?.forms[1];
  if (!form || exportStrokeSource(form.hanzi) !== "traditional") return [];
  return [{ ...entry, hanzi: form.hanzi, strokeCount: form.strokeCount, traditional: true }];
});
const searchable = [...catalogue, ...secondForms];

export async function searchWorksheetCharacters(raw: string): Promise<WorksheetSearchResult[]> {
  const term = raw.trim();
  if (!term || term.length > worksheetSearchLimit) return [];
  const candidates = searchCharacterLab(searchable, term, "", "").slice(0, 6);
  const models = await Promise.allSettled(candidates.map(row => readWorksheetModel(row.hanzi)));
  return candidates.flatMap((row,index)=>{
    const model = models[index];
    return model?.status === "fulfilled" && model.value ? [{...row,strokeCount:model.value.strokes.length}] : [];
  });
}
