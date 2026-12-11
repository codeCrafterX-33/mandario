'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ListeningEpisode } from '@/lib/listening-curriculum';
import type { LessonWord } from '@/lib/chinese-course';
import { speakingChallenge } from '@/lib/speaking-challenge';
import { LocalRecorder } from './local-recorder';
import { TranscriptLine } from './transcript';
import { LaoshiMessage } from '@/components/mascot/LaoshiMessage';
import { SelectField } from '@/components/ui/SelectField';

export function SpeakingStudio({ episode, urls, speed, words, claimAudio, onParticipation, onInspect }: {
  episode: ListeningEpisode; urls: string[]; speed: number; words: LessonWord[];
  claimAudio: (owner?: string) => void; onParticipation: (kind: 'shadowedLines' | 'recordedLines' | 'peekedLines' | 'completedRoles', value: number | string) => void;
  onInspect: (word: LessonWord) => void;
}) {
  const [mode, setMode] = useState<'echo' | 'role' | 'challenge'>('echo');
  const [role, setRole] = useState(episode.lines[0][0]);
  const [line, setLine] = useState(0);
  const [peek, setPeek] = useState(false);
  const [running, setRunning] = useState(false);
  const [timed, setTimed] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const [error, setError] = useState('');
  const partner = useRef<HTMLAudioElement>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const generation = useRef(0);
  const visited = useRef(new Set<number>());
  const challenge = speakingChallenge(episode);
  const roles = [...new Set(episode.lines.map(l => l[0]))];
  const learnerTurn = mode === 'role' && episode.lines[line][0] === role;
  useEffect(() => { if (partner.current) partner.current.playbackRate = speed; }, [speed]);
  const cancel = useCallback(() => { generation.current++; partner.current?.pause(); if (timer.current) clearInterval(timer.current); timer.current = null; setRemaining(0); setRunning(false); }, []);
  useEffect(() => {
    const audio = partner.current;
    const generationRef = generation;
    const stop = (e: Event) => { if ((e as CustomEvent).detail !== 'role') cancel(); };
    const hide = () => { if (document.hidden) cancel(); };
    window.addEventListener('mandario-listening-stop', stop); document.addEventListener('visibilitychange', hide);
    return () => { generationRef.current++; audio?.pause(); if (timer.current) clearInterval(timer.current); window.removeEventListener('mandario-listening-stop', stop); document.removeEventListener('visibilitychange', hide); };
  }, [cancel]);
  function advance(current: number) {
    visited.current.add(current);
    if (current + 1 >= episode.lines.length) {
      cancel();
      if (visited.current.size === episode.lines.length) onParticipation('completedRoles', role);
      return;
    }
    runLine(current + 1);
  }
  function runLine(index: number) {
    cancel(); claimAudio('role'); setLine(index); setPeek(false); setError(''); setRunning(true);
    const audio = partner.current; if (!audio) return;
    const current = ++generation.current;
    audio.onloadedmetadata = null; audio.loop = false; audio.src = urls[index]; audio.playbackRate = speed;
    const mine = mode === 'role' && episode.lines[index][0] === role;
    audio.onended = () => { if (generation.current === current) { if (mode === 'role') advance(index); else setRunning(false); } };
    if (!mine) { void audio.play().catch(() => { setRunning(false); setError('Playback paused. Tap Continue turn to resume.'); }); return; }
    if (timed) {
      const begin = () => {
        if (generation.current !== current || !Number.isFinite(audio.duration)) return;
        let seconds = Math.max(3, Math.ceil(audio.duration / speed * 1.3)); setRemaining(seconds);
        timer.current = setInterval(() => { seconds--; setRemaining(seconds); if (seconds <= 0) { if (timer.current) clearInterval(timer.current); timer.current = null; setRunning(false); } }, 1000);
      };
      audio.onloadedmetadata = begin; audio.load();
    }
  }
  return <div className="listening-studio">
    <h2>Speaking Studio</h2>
    <LaoshiMessage>Repeat a line, take a role in the conversation, or record an answer in your own words.</LaoshiMessage>
    <div className="listening-toolbar">
      <button aria-pressed={mode === 'echo'} onClick={() => { cancel(); visited.current.clear(); setMode('echo'); }}>Repeat &amp; compare</button>
      <button aria-pressed={mode === 'role'} onClick={() => { cancel(); visited.current.clear(); setMode('role'); }}>Role-play</button>
      {challenge && <button aria-pressed={mode === 'challenge'} onClick={() => { cancel(); claimAudio('role'); setMode('challenge'); }}>Speaking challenge</button>}
    </div>
    <audio ref={partner} preload="none" onError={() => { cancel(); setError('This line could not load. Try again.'); }} />
    {mode === 'challenge' && challenge ? <>
      <h3>Your turn</h3>
      <p>{challenge.task}</p>
      <blockquote lang="zh-Hans">{episode.lines[challenge.cue][1]}</blockquote>
      <button type="button" onClick={() => running ? cancel() : runLine(challenge.cue)}>{running ? 'Pause' : `Hear ${episode.lines[challenge.cue][0]}`}</button>
      <details><summary>Show the meaning</summary><p>{episode.lines[challenge.cue][3]}</p></details>
      <LocalRecorder key={`challenge-${episode.id}`} modelUrl={urls[challenge.example]} speed={speed} claimAudio={() => claimAudio('recorder')} onRecorded={() => onParticipation('recordedLines', challenge.example)} />
      {error && <p role="alert">{error}</p>}
    </> : <>
    {mode === 'role' ? <>
      <div className="listening-transcript-control">
        <SelectField
          label="Your role"
          name="speaking-role"
          value={role}
          onValueChange={value => { cancel(); setRole(value); visited.current.clear(); setLine(0); }}
          options={roles.map(r => ({ value: r, label: r }))}
        />
      </div>
      <label><input type="checkbox" checked={timed} onChange={e => { cancel(); setTimed(e.target.checked); }} /> Show a response timer (you control when to continue)</label>
      <button type="button" onClick={() => { visited.current.clear(); runLine(0); }}>Start role-play</button>
    </> : <div className="listening-transcript-control">
      <SelectField
        label="Practise a line"
        name="speaking-line"
        value={String(line)}
        onValueChange={value => { cancel(); claimAudio('role'); setLine(Number(value)); }}
        options={episode.lines.map((l, i) => ({ value: String(i), label: `Line ${i + 1} · ${l[0]}` }))}
      />
    </div>}
    <p>Line {line + 1} of {episode.lines.length} · {learnerTurn ? 'Your turn' : episode.lines[line][0]}</p>
    {learnerTurn ? <>
      <p className="listening-intent">{episode.intentCues?.[line] || episode.lines[line][3]}</p>
      <button onClick={() => { setPeek(true); onParticipation('peekedLines', line); }}>Peek at the Chinese</button>
      {peek && <TranscriptLine zh={episode.lines[line][1]} pinyin={episode.lines[line][2]} english={episode.lines[line][3]} layer={2} toneColors words={words} onInspect={onInspect} />}
      {remaining > 0 && <p role="timer">{remaining}s · Take your time; Continue turn is always available.</p>}
    </> : <TranscriptLine zh={episode.lines[line][1]} pinyin={episode.lines[line][2]} english={episode.lines[line][3]} layer={3} toneColors words={words} onInspect={onInspect} />}
    <div className="listening-toolbar">
      <button onClick={() => running ? cancel() : runLine(line)}>{running ? 'Pause practice' : mode === 'echo' ? 'Hear the example' : 'Resume turn'}</button>
      {mode === 'role' && learnerTurn && <button onClick={() => advance(line)}>Continue turn →</button>}
      {mode === 'echo' && <button onClick={() => onParticipation('shadowedLines', line)}>I practised this line aloud</button>}
    </div>
    {error && <p role="alert">{error}</p>}
    <LocalRecorder key={`${mode}-${role}-${line}`} modelUrl={urls[line]} speed={speed} claimAudio={() => claimAudio('recorder')} onRecorded={() => onParticipation('recordedLines', line)} />
    </>}
  </div>;
}
