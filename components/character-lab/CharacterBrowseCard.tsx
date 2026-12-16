import { Volume2 } from "lucide-react";
import type { CharacterLabCard } from "@/lib/character-lab-presentation";

export function CharacterBrowseCard({ character, progressLabel, disabled, onPractise, onPronounce }: {
  character: CharacterLabCard;
  progressLabel: string;
  disabled: boolean;
  onPractise: () => void;
  onPronounce: () => void;
}) {
  const example = character.cardExample;

  return (
    <article className="character-lab-tile">
      <div className="character-lab-card-head">
        <span className="character-lab-glyph" lang="zh-CN">{character.hanzi}</span>
        <div className="character-lab-card-word">
          <span lang="zh-Latn-pinyin">{character.pinyin}</span>
          <strong>{character.meaning}</strong>
        </div>
        <button type="button" className="character-lab-audio" onClick={onPronounce}
          aria-label={`Hear ${character.hanzi} in Mandarin`} title="Hear Mandarin pronunciation">
          <Volume2 size={18} aria-hidden="true" />
        </button>
      </div>
      {example && <div className="character-lab-card-example">
        <div className="character-lab-example-reading">
          <span lang="zh-CN">{example.hanzi}</span>
          <span lang="zh-Latn-pinyin">{example.pinyin}</span>
        </div>
        <span>{example.meaning}</span>
      </div>}
      <div className="character-lab-card-footer">
        <span>{character.radical && <>Radical: <span lang="zh-CN">{character.radical}</span> · </>}{character.strokeCount} {character.strokeCount === 1 ? "stroke" : "strokes"}</span>
        <button type="button" className="character-lab-text-button character-lab-card-practise"
          aria-label={`Practise ${character.hanzi} ${character.pinyin} ${character.meaning}`}
          disabled={disabled} onClick={onPractise}>
          {progressLabel === "New" ? "Practise" : progressLabel} <span aria-hidden="true">→</span>
        </button>
      </div>
    </article>
  );
}
