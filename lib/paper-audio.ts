type TimedAudio = Pick<HTMLMediaElement, "currentTime" | "duration" | "seeking" | "pause">;

// Playback updates must not chase the wall clock while a stream is buffering.
// Seek only when opening or explicitly resuming the recording.
export function syncPaperAudio(
  audio: TimedAudio,
  startedAtMs: number,
  listeningSeconds: number,
  seekToClock = false,
  nowMs = Date.now(),
) {
  const elapsed = Math.max(0, (nowMs - startedAtMs) / 1000);
  if (elapsed >= listeningSeconds) {
    audio.pause();
    return audio.currentTime;
  }
  if (seekToClock && !audio.seeking && Number.isFinite(audio.duration)) {
    const target = Math.min(elapsed, audio.duration);
    if (Math.abs(audio.currentTime - target) > 2) audio.currentTime = target;
  }
  return audio.currentTime;
}
