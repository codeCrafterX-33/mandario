'use client';

import { useEffect, useRef, useState } from 'react';
import { SelectField } from '@/components/ui/SelectField';
import { LaoshiMessage } from '@/components/mascot/LaoshiMessage';
import { showLaoshiToast } from '@/components/mascot/laoshi-toast-bus';
import type { LessonWord } from '@/lib/chinese-course';
import type { ListeningEpisode } from '@/lib/listening-curriculum';
import type { ListeningSubmission } from '@/lib/listening-progress';
import { emptyAssistance, emptyListening, emptySpeaking, mergePlayedRanges, playedRatio, qualifiesIndependent, union, type AssistanceMeta, type ListeningMeta, type SpeakingMeta, type PlayedRange } from '@/lib/listening-measurement';
import { readListeningRecovery, restoredCorrections } from '@/lib/listening-recovery';
import { TranscriptLine, WordInspector } from './transcript';
import { SpeakingStudio } from './speaking-studio';

export type ResumedListeningAttempt = {
  id: string; firstAnswers: number[]; nextQuestion: number; measurementVersion: number | null;
  independentScore: number | null; listeningMeta: ListeningMeta | null; assistanceMeta: AssistanceMeta | null; speakingMeta: SpeakingMeta | null;
};
export function ListeningPractice({ audioUrl, lineAudioUrls, episode, initialAttempt, canSave, contentVersion, words, previouslyPractised, recoveryScope = null }: {
  audioUrl: string; lineAudioUrls: string[]; episode: ListeningEpisode;
  initialAttempt: ResumedListeningAttempt | null; canSave: boolean; contentVersion: string;
  words: LessonWord[]; previouslyPractised: boolean; recoveryScope?: string | null;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const player = useRef<HTMLAudioElement>(null), linePlayer = useRef<HTMLAudioElement>(null);
  const [activeLine, setActiveLine] = useState<number | null>(null);
  const completedInitially = Boolean(initialAttempt && initialAttempt.firstAnswers.length === episode.questions.length);
  // A completed attempt reopens on the result screen so learners can continue
  // to Speaking Studio without taking the comprehension check again.
  const [tab, setTab] = useState<'check' | 'review' | 'speaking'>('check');
  const [answers, setAnswers] = useState(initialAttempt?.firstAnswers ?? []);
  const answersRef = useRef(answers);
  const [complete, setComplete] = useState(completedInitially);
  const completeRef = useRef(complete);
  const [started, setStarted] = useState(Boolean(initialAttempt?.firstAnswers.length || initialAttempt?.listeningMeta?.checkStarted));
  const [choice, setChoice] = useState<number | null>(null);
  const choiceRef = useRef<number | null>(null);
  function selectChoice(index: number | null) { choiceRef.current = index; setChoice(index); }
  const [speed, setSpeed] = useState(1);
  const [layer, setLayer] = useState(0);
  const [toneColors, setToneColors] = useState(true);
  const [loop, setLoop] = useState(false);
  const [word, setWord] = useState<LessonWord | null>(null);
  const [repairChoices, setRepairChoices] = useState<Record<number, number>>(() => restoredCorrections(initialAttempt?.assistanceMeta?.correctedQuestions ?? [], episode));
  const [error, setError] = useState('');
  const attemptId = useRef(initialAttempt?.id ?? null);
  const version = useRef(initialAttempt ? initialAttempt.measurementVersion : 1);
  const listening = useRef<ListeningMeta>(initialAttempt?.listeningMeta ?? { ...emptyListening(), repeated: previouslyPractised });
  const assistance = useRef<AssistanceMeta>(initialAttempt?.assistanceMeta ?? emptyAssistance());
  const speaking = useRef<SpeakingMeta>(initialAttempt?.speakingMeta ?? emptySpeaking());
  const [metricsTick, setMetricsTick] = useState(0);
  const [coverage, setCoverage] = useState(listening.current.playedRatio);
  const ranges = useRef<PlayedRange[]>([]), normalRanges = useRef<PlayedRange[]>([]);
  const lastSample = useRef<{ position: number; wall: number } | null>(null);
  const queue = useRef(Promise.resolve());
  const revision = useRef(0), pending = useRef<ListeningSubmission | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState('');
  const mounted = useRef(true);
  const lastSaveToastAt = useRef(0);
  const lastCompleteToastAt = useRef(0);

  const recoveryKey = recoveryScope ? JSON.stringify(['mandario:listening:v1', recoveryScope, episode.id, contentVersion, audioUrl]) : null;
  const baselineId = useRef(initialAttempt?.id ?? null);
  const [recoveryError, setRecoveryError] = useState(false);
  function snapshot(): ListeningSubmission {
    attemptId.current ??= crypto.randomUUID();
    return { attemptId: attemptId.current, episodeId: episode.id, contentVersion,
      firstAnswers: [...answersRef.current], nextQuestion: answersRef.current.length,
      ...(version.current === 1 ? { measurementVersion: 1 as const, listeningMeta: { ...listening.current } } : {}),
      assistanceMeta: structuredClone(assistance.current), speakingMeta: structuredClone(speaking.current) };
  }
  function backup(needsSave = pending.current !== null) {
    if (!recoveryKey) return;
    try {
      sessionStorage.setItem(recoveryKey, JSON.stringify({ baselineId: baselineId.current, submission: snapshot(),
        ranges: ranges.current, normalRanges: normalRanges.current, pending: needsSave }));
      setRecoveryError(false);
    } catch { setRecoveryError(true); }
  }
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || !recoveryKey) return;
    restored.current = true;
    let raw: string | null = null;
    try { raw = sessionStorage.getItem(recoveryKey); } catch { setRecoveryError(true); }
    const saved = readListeningRecovery(raw, episode, contentVersion, initialAttempt);
    if (!saved) return;
    const s = saved.submission;
    baselineId.current = saved.baselineId;
    attemptId.current = s.attemptId; version.current = s.measurementVersion ?? null;
    listening.current = s.listeningMeta ?? emptyListening();
    assistance.current = s.assistanceMeta!; speaking.current = s.speakingMeta!;
    if (initialAttempt?.id === s.attemptId) {
      version.current = initialAttempt.measurementVersion;
      const server = initialAttempt.listeningMeta;
      if (server) {
        listening.current = initialAttempt.firstAnswers.length === episode.questions.length ? server : {
          playedRatio: Math.max(server.playedRatio, listening.current.playedRatio),
          normalRatio: Math.max(server.normalRatio, listening.current.normalRatio),
          skippedAudio: server.skippedAudio || listening.current.skippedAudio,
          repeated: server.repeated || listening.current.repeated,
          assistedBeforeCheck: server.assistedBeforeCheck || listening.current.assistedBeforeCheck,
          checkStarted: server.checkStarted || listening.current.checkStarted,
        };
      }
      const a = initialAttempt.assistanceMeta, p = initialAttempt.speakingMeta;
      if (a) assistance.current = { slowModeUsed: a.slowModeUsed || assistance.current.slowModeUsed,
        maxTranscriptLayer: Math.max(a.maxTranscriptLayer, assistance.current.maxTranscriptLayer),
        replayEvents: union(a.replayEvents, assistance.current.replayEvents).slice(0, 500),
        correctedQuestions: union(a.correctedQuestions, assistance.current.correctedQuestions) };
      if (p) speaking.current = { shadowedLines: union(p.shadowedLines, speaking.current.shadowedLines),
        recordedLines: union(p.recordedLines, speaking.current.recordedLines),
        peekedLines: union(p.peekedLines, speaking.current.peekedLines),
        completedRoles: union(p.completedRoles, speaking.current.completedRoles) };
    }
    answersRef.current = s.firstAnswers; setAnswers(s.firstAnswers);
    completeRef.current = s.firstAnswers.length === episode.questions.length; setComplete(completeRef.current);
    setStarted(Boolean(s.firstAnswers.length || s.listeningMeta?.checkStarted));
    setCoverage(listening.current.playedRatio); ranges.current = saved.ranges; normalRanges.current = saved.normalRanges;
    setRepairChoices(restoredCorrections(assistance.current.correctedQuestions, episode));
    if (saved.pending) enqueue(snapshot());
    // The page keys this component by learner, episode and content version.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function enqueue(snapshot: ListeningSubmission) {
    if (!canSave) return;
    pending.current = snapshot; const current = ++revision.current; setSaveState('saving');
    queue.current = queue.current.then(async () => {
      if (!mounted.current) return;
      try {
        const response = await fetch('/api/learn/listening', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(snapshot), keepalive: true });
        const body = await response.json().catch(() => null);
        if (!response.ok) throw new Error(body?.error ?? 'Progress could not be saved. Please retry.');
        if (mounted.current && current === revision.current) {
          pending.current = null; setSaveState('saved');
          // Server may mark a simultaneous/new attempt as repeated.
          if (body.attempt?.listeningMeta?.repeated) listening.current.repeated = true;
          backup(false);
          setMetricsTick(t => t + 1);
          const now = Date.now();
          if (now - lastSaveToastAt.current > 8000 && now - lastCompleteToastAt.current > 4000) {
            lastSaveToastAt.current = now;
            showLaoshiToast({ mood: 'tip', message: 'Progress saved to your account.', dedupeKey: 'listening-save', durationMs: 2800 });
          }
        }
      } catch (e) {
        if (mounted.current && current === revision.current) {
          const message = e instanceof Error ? e.message : 'Please retry saving.';
          setSaveState('error'); setSaveError(message);
          showLaoshiToast({ mood: 'strict', title: 'Could not save progress', message, dedupeKey: 'listening-save-error', durationMs: 5000 });
        }
      }
    });
  }
  function persist() {
    setMetricsTick(t => t + 1);
    const submission = snapshot();
    backup(canSave);
    if (canSave) enqueue(submission);
  }

  function claimAudio(owner = 'practice') {
    player.current?.pause(); linePlayer.current?.pause();
    window.dispatchEvent(new CustomEvent('mandario-listening-stop', { detail: owner }));
  }
  useEffect(() => {
    mounted.current = true;
    const full = player.current, line = linePlayer.current;
    // Send the latest snapshot directly: queued callbacks may not run before unload.
    // The API merges duplicate/out-of-order requests without replacing first answers.
    const flush = () => {
      if (pending.current) void fetch('/api/learn/listening', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pending.current), keepalive: true }).catch(() => {});
    };
    const hide = () => { if (document.hidden) flush(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', hide);
    return () => { flush(); window.removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', hide); mounted.current = false; full?.pause(); line?.pause(); window.dispatchEvent(new CustomEvent('mandario-listening-stop')); };
  }, []);
  function sample() {
    const audio = player.current; if (!audio || audio.seeking || audio.paused || !Number.isFinite(audio.duration)) { lastSample.current = null; return; }
    const now = performance.now(), last = lastSample.current;
    if (last) {
      const delta = audio.currentTime - last.position, elapsed = (now - last.wall) / 1000;
      if (delta > 0 && delta <= elapsed * audio.playbackRate + .3 && elapsed < 2) {
        ranges.current = mergePlayedRanges(ranges.current, [last.position, audio.currentTime], audio.duration);
        if (Math.abs(audio.playbackRate - 1) < .01) normalRanges.current = mergePlayedRanges(normalRanges.current, [last.position, audio.currentTime], audio.duration);
        if (!started) {
          listening.current.playedRatio = Math.max(listening.current.playedRatio, playedRatio(ranges.current, audio.duration));
          listening.current.normalRatio = Math.max(listening.current.normalRatio, playedRatio(normalRanges.current, audio.duration));
          setCoverage(listening.current.playedRatio);
          backup();
        }
      }
    }
    lastSample.current = { position: audio.currentTime, wall: now };
  }
  function setRate(rate: number) {
    setSpeed(rate); if (player.current) player.current.playbackRate = rate; if (linePlayer.current) linePlayer.current.playbackRate = rate;
    if (rate !== 1) {
      assistance.current.slowModeUsed = true;
      if (!completeRef.current) listening.current.assistedBeforeCheck = true;
      persist();
    }
  }
  function replay(line: number) {
    claimAudio(); const audio = linePlayer.current; if (!audio) return;
    const targetUrl = lineAudioUrls[line];
    if (!targetUrl) { setError('This line could not load. Please replay it.'); return; }
    setError('');
    setActiveLine(line);
    const resolved = new URL(targetUrl, window.location.href).href;
    if (audio.src !== resolved) audio.src = targetUrl;
    else audio.currentTime = 0;
    audio.playbackRate = speed; audio.loop = loop;
    assistance.current.replayEvents = union(assistance.current.replayEvents, [crypto.randomUUID()]).slice(0, 500); persist();
    void audio.play().catch(() => setError('Playback paused. Press play on the line player.'));
  }
  function scrollToPracticeTop() {
    if (typeof window === 'undefined') return;
    const behavior = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    sectionRef.current?.scrollIntoView({ behavior, block: 'start' });
  }
  function open(next: typeof tab, scrollToTop = false) {
    claimAudio(); setActiveLine(null); setLoop(false); if (linePlayer.current) linePlayer.current.loop = false;
    if (!completeRef.current && next !== 'check') listening.current.assistedBeforeCheck = true;
    if (next !== 'check') { assistance.current.maxTranscriptLayer = Math.max(assistance.current.maxTranscriptLayer, next === 'speaking' ? 3 : layer); persist(); }
    setTab(next);
    if (scrollToTop) scrollToPracticeTop();
  }
  function begin(skip: boolean) {
    listening.current.checkStarted = true; listening.current.skippedAudio ||= skip;
    setStarted(true); selectChoice(null); persist();
  }
  function submitAnswer() {
    const selected = choiceRef.current;
    if (selected === null || completeRef.current || answersRef.current.length >= episode.questions.length) return;
    selectChoice(null);
    const next = [...answersRef.current, selected]; answersRef.current = next; setAnswers(next);
    if (next.length === episode.questions.length) {
      completeRef.current = true; setComplete(true); setActiveLine(null); setTab('check'); claimAudio(); scrollToPracticeTop();
      const finalScore = next.filter((answer, i) => answer === episode.questions[i].answer).length;
      lastCompleteToastAt.current = Date.now();
      showLaoshiToast({
        mood: 'clap',
        title: 'Episode complete!',
        message: `Finished "${episode.title}" (${finalScore} / ${episode.questions.length}).`,
        dedupeKey: `complete:${episode.id}`,
      });
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('mandario-listening-completed', { detail: episode.id }));
    }
    persist();
  }
  function participation(kind: keyof SpeakingMeta, value: number | string) {
    if (kind === 'completedRoles') speaking.current.completedRoles = union(speaking.current.completedRoles, [String(value)]);
    else speaking.current[kind] = union(speaking.current[kind], [Number(value)]);
    persist();
  }
  const question = episode.questions[answers.length];
  const score = answers.filter((answer, i) => answer === episode.questions[i].answer).length;
  const resultLabel = version.current !== 1 ? 'Earlier check · listening conditions not recorded' : qualifiesIndependent(listening.current) ? 'Independent listening check' : listening.current.repeated ? 'Repeat listening practice' : 'Assisted or skipped listening check';
  void metricsTick;
  return <section ref={sectionRef} className="listening-practice">
    <div className="listening-toolbar listening-tabs" aria-label="Practice sections">
      <button type="button" aria-pressed={tab === 'check'} onClick={() => open('check')}>Listening Check{complete ? ' ✓' : ''}</button>
      <button type="button" aria-pressed={tab === 'review'} onClick={() => open('review')}>Guided Review</button>
      <button type="button" aria-pressed={tab === 'speaking'} onClick={() => open('speaking')}>Speaking Studio</button>
    </div>
    <div className="listening-toolbar" aria-label="Playback speed"><span>Speed</span>{[.8, 1].map(rate => <button type="button" key={rate} aria-pressed={speed === rate} onClick={() => setRate(rate)}>{rate.toFixed(1)}x</button>)}</div>
    <audio ref={player} controls preload="metadata" src={audioUrl} aria-label={`${episode.trackId.toUpperCase()} full conversation`}
      onPlay={() => { linePlayer.current?.pause(); window.dispatchEvent(new CustomEvent('mandario-listening-stop')); lastSample.current = { position: player.current!.currentTime, wall: performance.now() }; setError(''); }}
      onTimeUpdate={sample} onSeeking={() => { lastSample.current = null; }} onPause={() => { lastSample.current = null; }}
      onRateChange={() => { const rate = player.current?.playbackRate ?? 1; if (rate !== speed) setRate(rate); }}
      onError={() => setError('The recording could not load. Please reload or use Skip to questions.')} />
    <div className="listening-line-bar" hidden={tab !== 'review' || activeLine === null}>
      {activeLine !== null && <p className="listening-line-bar-title">Line {activeLine + 1}{episode.lines[activeLine] ? ` · ${episode.lines[activeLine][0]}` : ''}</p>}
      <audio ref={linePlayer} controls preload="none" aria-label="Selected dialogue line" onPlay={() => { player.current?.pause(); window.dispatchEvent(new CustomEvent('mandario-listening-stop')); }} onError={() => setError('This line could not load. Please replay it.')} />
      <div className="listening-toolbar">
        <button type="button" aria-pressed={loop} onClick={() => { setLoop(!loop); if (linePlayer.current) linePlayer.current.loop = !loop; }}>Loop this line: {loop ? 'on' : 'off'}</button>
        <button type="button" onClick={() => { claimAudio(); setActiveLine(null); setLoop(false); if (linePlayer.current) linePlayer.current.loop = false; }}>Close</button>
      </div>
    </div>
    {error && <p role="alert">{error}</p>}
    <p role="status">{saveState === 'saving' ? 'Saving progress…' : saveState === 'saved' ? 'Progress saved to your account.' : ''}</p>
    {saveState === 'error' && <div role="alert"><p>{saveError}</p><button type="button" onClick={() => { if (pending.current) enqueue(pending.current); }}>Retry save</button></div>}
    {recoveryError && <p role="alert">Browser recovery is unavailable. {canSave ? 'Keep this page open until your progress is saved.' : 'Keep this page open to retain your practice.'}</p>}
    {!canSave && <p>Account sync is unavailable. Your practice stays in this tab for this session.</p>}
    {tab === 'check' && (!complete ? <>
      <h2>Listening Check</h2>
      <LaoshiMessage>
        <p>Listen to the conversation, then answer {episode.questions.length} questions about what you hear. Answer every question before checking clues.</p>
        {episode.preListen?.map(phrase => (
          <p key={phrase.chinese} className="listening-phrase">
            <strong lang="zh-Hans">{phrase.chinese}</strong> <span>{phrase.pinyin}</span><br />{phrase.english}
          </p>
        ))}
      </LaoshiMessage>
      {!started ? <>
        <p>{Math.round(coverage * 100)}% of the conversation played. Listen to at least 80% before starting, or choose to skip.</p>
        <progress value={coverage} max={1} aria-label="Conversation playback coverage" />
        <div className="listening-toolbar"><button type="button" disabled={coverage < .8} onClick={() => begin(false)}>Ready for the questions</button><button type="button" onClick={() => begin(true)}>Skip to questions</button></div>
      </> : question && <div className="listening-check-card">
        <p className="listening-card-eyebrow">Question {answers.length + 1} of {episode.questions.length}</p>
        <h3>{question.prompt}</h3>
        <div className="listening-options">{question.options.map((label, i) => <button type="button" key={label} aria-pressed={choice === i} onClick={() => selectChoice(i)}>{label}</button>)}</div>
        <div className="listening-actions">
          <button type="button" className="listening-primary-btn" disabled={choice === null} onClick={submitAnswer}>{answers.length + 1 === episode.questions.length ? 'Finish listening check' : 'Save answer & next question'}</button>
        </div>
        <p>Your first answer is saved when you continue. Feedback appears after the final question.</p>
      </div>}
    </> : <>
      <h2>Listening Check complete</h2>
      <LaoshiMessage>You finished this Listening Check ({score} / {episode.questions.length}). Open Guided Review to inspect your answers and transcript, or start a fresh attempt.</LaoshiMessage>
      <p>{resultLabel}: {score} / {episode.questions.length}</p>
      <div className="listening-actions">
        <button type="button" className="listening-primary-btn" onClick={() => open('review', true)}>Open Guided Review</button>
        <button type="button" className="listening-secondary-btn" onClick={() => open('speaking', true)}>Go to Speaking Studio</button>
      </div>
    </>)}
    {tab === 'review' && <>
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
                <button type="button" className="listening-clue-btn" aria-pressed={activeLine === q.line} onClick={() => replay(q.line)}>
                  {activeLine === q.line ? `Playing line ${q.line + 1}` : `Replay line ${q.line + 1}`}
                </button>
              </div>
            </> : <>
              <p className="listening-answer-summary">Your first answer: <span className="listening-wrong-choice">{q.options[answers[i]]}</span>. Listen to the clue and try again.</p>
              <div className="listening-clue-row">
                <p className="listening-clue-text">{q.cue}</p>
                <button type="button" className="listening-clue-btn" aria-pressed={activeLine === q.line} onClick={() => replay(q.line)}>
                  {activeLine === q.line ? `Playing line ${q.line + 1}` : 'Hear the clue'}
                </button>
              </div>
              <div className="listening-options">{q.options.map((option, j) => {
                const isSelected = repairChoices[i] === j;
                const stateClass = isSelected ? (j === q.answer ? 'is-correct' : 'is-wrong') : '';
                return <button type="button" key={j} className={stateClass || undefined} aria-pressed={isSelected} onClick={() => {
                  setRepairChoices(c => ({ ...c, [i]: j }));
                  if (j === q.answer) { assistance.current.correctedQuestions = union(assistance.current.correctedQuestions, [i]); persist(); }
                }}>{option}</button>;
              })}</div>
              <p aria-live="polite" className="listening-repair-feedback">{repairChoices[i] === undefined ? '' : repairChoices[i] === q.answer ? 'Correct in assisted practice.' : 'Replay the clue and try again.'}</p>
            </>}
          </article>;
        })}</div>
      </>}
      <div className="listening-transcript-control"><SelectField label="Transcript" name="transcript" value={String(layer)} onValueChange={value => {
        const next = Number(value); setLayer(next); assistance.current.maxTranscriptLayer = Math.max(assistance.current.maxTranscriptLayer, next); if (!completeRef.current && next > 0) listening.current.assistedBeforeCheck = true; persist();
      }} options={['Audio only', 'Chinese', 'Chinese and pinyin', 'With English'].map((label, i) => ({ value: String(i), label }))} /></div>
      {layer >= 2 && <label><input type="checkbox" checked={toneColors} onChange={e => setToneColors(e.target.checked)} /> Tone colors</label>}
      {layer === 0 && <p className="listening-transcript-hint">Audio only — choose Chinese, Chinese and pinyin, or With English above to reveal the transcript.</p>}
      <ol className="listening-book" aria-label="Conversation pages">{episode.lines.map(([speaker, zh, pinyin, english], i) => <li key={i}><button type="button" aria-pressed={activeLine === i} onClick={() => replay(i)}>Hear {speaker} · line {i + 1}</button><TranscriptLine zh={zh} pinyin={pinyin} english={english} layer={layer} toneColors={toneColors} words={words} onInspect={setWord} /></li>)}</ol>
    </>}
    {tab === 'speaking' && <><SpeakingStudio episode={episode} urls={lineAudioUrls} speed={speed} words={words} claimAudio={claimAudio} onParticipation={participation} onInspect={setWord} /><p>{speaking.current.shadowedLines.length} lines practised aloud · {speaking.current.recordedLines.length} lines recorded · {speaking.current.completedRoles.length} roles completed. Participation only; no pronunciation grade.</p></>}
    {word && tab !== 'check' && <WordInspector key={word.hanzi} word={word} canSave={canSave} />}
    {complete && <div className="listening-actions">
      {tab === 'review' && <button type="button" className="listening-primary-btn" onClick={() => open('speaking', true)}>Continue to Speaking Studio</button>}
      <button type="button" className="listening-secondary-btn" onClick={() => {
        claimAudio(); if (player.current) player.current.currentTime = 0;
        baselineId.current = attemptId.current ?? baselineId.current;
        attemptId.current = null; version.current = 1; listening.current = { ...emptyListening(), repeated: true }; assistance.current = emptyAssistance(); speaking.current = emptySpeaking();
        answersRef.current = []; completeRef.current = false; ranges.current = []; normalRanges.current = []; pending.current = null; revision.current++;
        setAnswers([]); setComplete(false); setStarted(false); setCoverage(0); selectChoice(null); setLayer(0); setWord(null); setRepairChoices({}); setSaveState('idle'); setActiveLine(null); setLoop(false); setTab('check'); setRate(1);
        backup(false);
        scrollToPracticeTop();
      }}>Start another listening attempt</button>
    </div>}
  </section>;
}
