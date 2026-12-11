import type {CharacterLabCard} from "@/lib/character-lab-presentation";

export function CharacterBrowseCard({ character, progressLabel, disabled, onPractise }: {
  character: CharacterLabCard;
  progressLabel: string;
  disabled: boolean;
  onPractise: () => void;
}) {
  const id = `character-lab-card-${character.id}`;
  const example = character.cardExample;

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
