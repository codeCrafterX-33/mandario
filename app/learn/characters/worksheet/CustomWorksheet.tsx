import Link from "next/link";
import { WorksheetBuilder } from "@/components/character-lab/WorksheetBuilder";
import { readWorksheetPreview } from "@/lib/worksheet-preview";
import { parseWorksheetCharacters, worksheetGenerationDay, worksheetPage, worksheetSize } from "@/lib/worksheet-input";

export type CustomWorksheetQuery = { characters?: string | string[]; size?: string | string[]; pinyin?: string | string[]; art?: string | string[]; day?: string | string[]; page?: string | string[] };

export async function CustomWorksheet({query}: {query: CustomWorksheetQuery}) {
  const input = parseWorksheetCharacters(query.characters);
  const options = {
    size: worksheetSize(query.size), pinyin:query.pinyin==="1", art:query.art==="1", day:worksheetGenerationDay(query.day), page:worksheetPage(query.page),
  };
  const initialResult = input.characters ? await readWorksheetPreview({...options,characters:input.characters}) : null;
  return <>
    <Link href="/learn/characters" className="character-lab-back" prefetch={false}>← Character Lab</Link>
    <WorksheetBuilder initialText={input.text} initialOptions={options} initialResult={initialResult}
      initialError={query.characters !== undefined ? input.error : undefined} />
  </>;
}
