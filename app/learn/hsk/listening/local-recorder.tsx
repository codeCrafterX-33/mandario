'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

export function LocalRecorder({ modelUrl, speed, claimAudio, onRecorded }: {
  modelUrl: string; speed: number; claimAudio: () => void; onRecorded: () => void;
}) {
  const [status, setStatus] = useState<'idle' | 'requesting' | 'recording'>('idle');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const blobUrl = useRef('');
  const token = useRef(0);
  const mounted = useRef(true);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const model = useRef<HTMLAudioElement>(null);
  const own = useRef<HTMLAudioElement>(null);
  const compare = useRef(false);
  const callback = useRef(onRecorded); callback.current = onRecorded;

  useEffect(() => { if (model.current) model.current.playbackRate = speed; }, [speed]);
  const release = useCallback(() => {
    stream.current?.getTracks().forEach(track => track.stop()); stream.current = null;
    if (timer.current) clearInterval(timer.current); timer.current = null;
  }, []);
  const stop = useCallback(() => {
    const recording = recorder.current?.state === 'recording';
    if (recording) recorder.current!.stop();
    release();
    if (!recording && mounted.current) setStatus('idle');
  }, [release]);
  useEffect(() => {
    mounted.current = true;
    const interrupt = (event?: Event) => { if ((event as CustomEvent | undefined)?.detail === 'recorder') return; token.current += recorder.current?.state === 'recording' ? 0 : 1; compare.current = false; model.current?.pause(); own.current?.pause(); stop(); };
    const hide = () => { if (document.hidden) interrupt(); };
    window.addEventListener('mandario-listening-stop', interrupt);
    window.addEventListener('pagehide', interrupt);
    document.addEventListener('visibilitychange', hide);
    return () => {
      mounted.current = false; token.current++; interrupt();
      if (blobUrl.current) URL.revokeObjectURL(blobUrl.current);
      window.removeEventListener('mandario-listening-stop', interrupt);
      window.removeEventListener('pagehide', interrupt);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [stop]);

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Recording is unavailable in this browser. You can still practise aloud and replay the model.'); return;
    }
    claimAudio(); compare.current = false; model.current?.pause(); own.current?.pause(); setError(''); setStatus('requesting');
    const request = ++token.current;
    try {
      const input = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current || request !== token.current) { input.getTracks().forEach(t => t.stop()); return; }
      stream.current = input;
      const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find(t => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(input, mime ? { mimeType: mime } : undefined);
      recorder.current = rec;
      const chunks: Blob[] = []; const began = performance.now();
      rec.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      rec.onerror = () => { if (mounted.current) setError('Recording stopped unexpectedly. Please try again.'); stop(); };
      rec.onstop = () => {
        release();
        if (!mounted.current || request !== token.current) return;
        setStatus('idle');
        if (!chunks.length || performance.now() - began < 300) return;
        if (blobUrl.current) URL.revokeObjectURL(blobUrl.current);
        blobUrl.current = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType }));
        setUrl(blobUrl.current); callback.current();
      };
      rec.start(); setSeconds(0); setStatus('recording');
      timer.current = setInterval(() => {
        const elapsed = Math.floor((performance.now() - began) / 1000); setSeconds(elapsed);
        if (elapsed >= 60) stop();
      }, 250);
    } catch {
      if (!mounted.current || request !== token.current) return;
      release(); if (mounted.current) { setStatus('idle'); setError('Microphone access was unavailable. Allow it in your browser to record, or continue practising aloud.'); }
    }
  }
  function cancelRequest() { token.current++; release(); setStatus('idle'); }
  function beginCompare() {
    claimAudio(); own.current?.pause(); compare.current = true;
    if (model.current) { model.current.currentTime = 0; void model.current.play().catch(() => { compare.current = false; setError('Press play to hear the model, then your recording.'); }); }
  }
  return <div className="listening-recorder">
    <p>Your recording stays in this tab and is discarded when you change practice or reload. Nothing is uploaded. Maximum 60 seconds.</p>
    <div className="listening-toolbar">
      {status === 'idle' && <button onClick={() => void start()}>{url ? 'Record again' : 'Record my response'}</button>}
      {status === 'requesting' && <button onClick={cancelRequest}>Cancel microphone request</button>}
      {status === 'recording' && <button onClick={stop}>Stop recording · {seconds}s</button>}
      {url && status === 'idle' && <><button onClick={beginCompare}>Compare model → me</button><button onClick={() => {
        claimAudio(); compare.current = false; model.current?.pause(); own.current?.pause(); URL.revokeObjectURL(blobUrl.current); blobUrl.current = ''; setUrl('');
      }}>Discard recording</button></>}
    </div>
    <p role="status">{status === 'recording' ? 'Microphone recording now.' : status === 'requesting' ? 'Waiting for microphone permission…' : ''}</p>
    {error && <p role="alert">{error}</p>}
    <audio ref={model} controls onPlay={() => { claimAudio(); own.current?.pause(); }} src={modelUrl} preload="none" aria-label="Model for comparison" onEnded={() => {
      if (compare.current && own.current) { compare.current = false; own.current.currentTime = 0; void own.current.play().catch(() => setError('Press play on your recording to finish comparing.')); }
    }} />
    {url && status === 'idle' && <audio ref={own} controls src={url} aria-label="Your local recording" onPlay={() => { claimAudio(); model.current?.pause(); }} />}
    {url && <p>Self-check: Did I express the meaning? Did I use the phrase? Compare the rhythm with the model. Recording is participation, not a pronunciation score.</p>}
  </div>;
}
