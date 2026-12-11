'use client';
import Link from 'next/link';
import { useState } from 'react';
import { RubyText } from '@/components/learn/steps/shared';
import type { placementStages } from '@/lib/course-practice';
import { placementDecision } from '@/lib/placement';

export function PlacementCheck({ stages }: { stages: ReturnType<typeof placementStages> }) {
  const [stage, setStage] = useState(0);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [choice, setChoice] = useState<number | null>(null);
  const [showPinyin, setShowPinyin] = useState(true);
  const level = stages[stage];
  const decision = placementDecision(answers);
  if (decision !== 'ask') {
    const firstMiss = answers.indexOf(false);
    const lesson = firstMiss >= 0 ? level.items[firstMiss] : level.items[level.items.length - 1];
    return <div aria-live="polite">
      <p className="practice-meta">Your suggested starting point</p>
      <h2>HSK {stage + 1} · {lesson.lessonTitle}</h2>
      <p>{decision === 'advance' ? 'You worked through all six levels. Try this advanced lesson, then check your listening and reading with a mock exam.' : 'This lesson practises a pattern from your check. Start here and move through the level at your own pace.'}</p>
      <Link className="practice-primary" href={`/learn/${lesson.slug}`}>Open recommended lesson</Link>
      <p><Link className="practice-link" href="/learn?track=hsk">Choose a different level</Link></p>
    </div>;
  }
  const item = level.items[answers.length];
  function submit() {
    if (choice === null) return;
    const next = [...answers, item.choices[choice].correct];
    if (placementDecision(next) === 'advance' && stage < stages.length - 1) {
      setStage(stage + 1); setAnswers([]);
    } else setAnswers(next);
    setChoice(null);
  }
  return <>
    <div className="placement-controls">
      <p className="practice-meta" aria-live="polite">HSK {stage + 1} · Question {answers.length + 1}</p>
      <button type="button" className="placement-pinyin" role="switch" aria-label="Pinyin"
        aria-checked={showPinyin} onClick={() => setShowPinyin(!showPinyin)}>
        Pinyin {showPinyin ? 'on' : 'off'}
      </button>
    </div>
    <div aria-live="polite">
      <h2>{item.prompt}</h2>
      <p className="placement-sentence" lang="zh-Hans"><RubyText text={item.sentence} showPinyin={showPinyin} colored={false} /></p>
    </div>
    <div className="practice-options">{item.choices.map((option, i) =>
      <button className="practice-option" key={option.text} aria-pressed={choice === i} onClick={() => setChoice(i)}>
        <span lang="zh-Hans"><RubyText text={option.text} pinyin={option.pinyin} showPinyin={showPinyin} colored={false} /></span>
      </button>)}</div>
    <button className="practice-primary" disabled={choice === null} onClick={submit}>Check and continue</button>
    <p><Link className="practice-link" href="/learn?track=hsk">I know my level · Browse courses</Link></p>
  </>;
}
