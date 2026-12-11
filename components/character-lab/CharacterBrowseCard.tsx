import { characterLabCardExamples, characterLabHsk2CardExamples } from "@/lib/character-lab-card-examples";
import type { CharacterLabEntry, CharacterLabLevel } from "@/lib/character-lab-corpus";

export function CharacterBrowseCard({ character, level, progressLabel, disabled, onPractise }: {
  character: CharacterLabEntry;
  level: CharacterLabLevel;
  progressLabel: string;
  disabled: boolean;
  onPractise: () => void;
}) {
  const id = `character-lab-card-${character.id}`;
  const example = (level === 2 ? characterLabHsk2CardExamples : characterLabCardExamples)[character.hanzi];

  return (
    <button type="button" className="character-lab-tile" disabled={disabled} onClick={onPractise}
      aria-labelledby={`${id}-word`} aria-describedby={example ? `${id}-example ${id}-status` : `${id}-status`}>
      <span id={`${id}-word`} className="character-lab-card-head">
        <span className="sr-only">Practise </span>
        <span className="character-lab-glyph" lang="zh-CN">{character.hanzi}</span>
        <span className="character-lab-card-word">
          <span lang="zh-Latn-pinyin">{character.pinyin}</span>
          <strong>{character.meaning}</strong>
        </span>
      </span>
      {example && <span id={`${id}-example`} className="character-lab-card-example">
        {example.supplemental
          ? <span className="character-lab-card-extra">Extra example</span>
          : <span className="sr-only">Lesson example: </span>}
        <span lang="zh-CN">{example.hanzi}</span>
        <span lang="zh-Latn-pinyin">{example.pinyin}</span>
        <span>{example.meaning}</span>
      </span>}
      <span className="character-lab-card-footer">
        <span id={`${id}-status`}>{progressLabel}</span>
        <span aria-hidden="true">→</span>
      </span>
    </button>
  );
}
