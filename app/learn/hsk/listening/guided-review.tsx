'use client';

import { SelectField } from '@/components/ui/SelectField';
import { LaoshiMessage } from '@/components/mascot/LaoshiMessage';
import type { LessonWord } from '@/lib/chinese-course';
import type { ListeningEpisode } from '@/lib/listening-curriculum';
import { TranscriptLine } from './transcript';

type GuidedReviewProps = {
  episode: ListeningEpisode;
  complete: boolean;
  answers: number[];
  score: number;
  resultLabel: string;
  repairChoices: Record<number, number>;
  onRepair: (question: number, choice: number) => void;
  playingLine: number | null;
  replay: (line: number) => void;
  layer: number;
  onLayerChange: (layer: number) => void;
  toneColors: boolean;
  onToneColors: (value: boolean) => void;
  words: LessonWord[];
  onInspect: (word: LessonWord) => void;
};

export default function GuidedReview({
  episode, complete, answers, score, resultLabel, repairChoices, onRepair, playingLine, replay,
  layer, onLayerChange, toneColors, onToneColors, words, onInspect,
}: GuidedReviewProps) {
  return <>
    <h2>Guided Review</h2>
    <LaoshiMessage>{complete
      ? `Review all ${episode.questions.length} questions below. Questions you got right show your saved answer; missed questions let you replay the clue and practise again.`
      : 'You can explore the transcript now. When you return to Listening Check, your result will be recorded as assisted practice.'}</LaoshiMessage>
    {complete && <>
      <p>{resultLabel}: {score} / {episode.questions.length}</p>
      <p>This listening result stays unchanged during review and speaking practice.</p>
      <div className="listening-repairs">{episode.questions.map((q, i) => {
        const isFirstCorrect = answers[i] === q.answer;
        const isRepaired = !isFirstCorrect && repairChoices[i] === q.answer;
        const statusLabel = isFirstCorrect ? 'Correct' : isRepaired ? 'Corrected in review' : 'Practise again';
        const statusClass = isFirstCorrect ? 'is-correct' : isRepaired ? 'is-repaired' : 'is-missed';
        return <article key={i} className="listening-review-card">
          <div className="listening-card-head">
            <span className="listening-card-eyebrow">Question {i + 1} of {episode.questions.length}</span>
            <span className={`listening-status-badge ${statusClass}`}>{statusLabel}</span>
          </div>
          <h3>{q.prompt}</h3>
          {isFirstCorrect ? <>
            <p className="listening-answer-summary">Correct on your first answer: <strong>{q.options[answers[i]]}</strong></p>
            <ul className="listening-review-choices" aria-label={`Question ${i + 1} choices`}>
              {q.options.map((option, j) => (
                <li key={j} className={j === q.answer ? 'is-correct' : undefined}>
                  <span>{option}</span>
                  {j === q.answer && <span className="listening-choice-tag">✓ Your answer</span>}
                </li>
              ))}
            </ul>
            <div className="listening-clue-row">
              <p className="listening-clue-text">Clue: {q.cue}</p>
              <button type="button" className="listening-clue-btn" aria-pressed={playingLine === q.line} onClick={() => replay(q.line)}>
                {playingLine === q.line ? `Playing line ${q.line + 1}` : `Replay line ${q.line + 1}`}
              </button>
            </div>
          </> : <>
            <p className="listening-answer-summary">Your first answer: <span className="listening-wrong-choice">{q.options[answers[i]]}</span>. Listen to the clue and try again.</p>
            <div className="listening-clue-row">
              <p className="listening-clue-text">{q.cue}</p>
              <button type="button" className="listening-clue-btn" aria-pressed={playingLine === q.line} onClick={() => replay(q.line)}>
                {playingLine === q.line ? `Playing line ${q.line + 1}` : 'Hear the clue'}
              </button>
            </div>
            <div className="listening-options">{q.options.map((option, j) => {
              const isSelected = repairChoices[i] === j;
              const stateClass = isSelected ? (j === q.answer ? 'is-correct' : 'is-wrong') : '';
              return <button type="button" key={j} className={stateClass || undefined} aria-pressed={isSelected} onClick={() => onRepair(i, j)}>{option}</button>;
            })}</div>
            <p aria-live="polite" className="listening-repair-feedback">{repairChoices[i] === undefined ? '' : repairChoices[i] === q.answer ? 'Correct in assisted practice.' : 'Replay the clue and try again.'}</p>
          </>}
        </article>;
      })}</div>
    </>}
    <div className="listening-transcript-control"><SelectField label="Transcript" name="transcript" value={String(layer)} onValueChange={value => onLayerChange(Number(value))} options={['Audio only', 'Chinese', 'Chinese and pinyin', 'With English'].map((label, i) => ({ value: String(i), label }))} /></div>
    {layer >= 2 && <label><input type="checkbox" checked={toneColors} onChange={e => onToneColors(e.target.checked)} /> Tone colors</label>}
    {layer === 0 && <p className="listening-transcript-hint">Audio only — choose Chinese, Chinese and pinyin, or With English above to reveal the transcript.</p>}
    <ol className="listening-book" aria-label="Conversation pages">{episode.lines.map(([speaker, zh, pinyin, english], i) => <li key={i}><button type="button" aria-pressed={playingLine === i} onClick={() => replay(i)}>Hear {speaker} · line {i + 1}</button><TranscriptLine zh={zh} pinyin={pinyin} english={english} layer={layer} toneColors={toneColors} words={words} onInspect={onInspect} /></li>)}</ol>
  </>;
}
