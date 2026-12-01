export type TimedAudio = Pick<HTMLMediaElement, "currentTime" | "duration" | "seeking" | "pause"> & {
  readyState?: number;
};

export type PaperAudioSyncResult = {
  position: number;
  ended: boolean;
  sought: boolean;
  pendingSeek: boolean;
};

// Playback updates must not chase the wall clock while a stream is buffering.
// Seek only when opening or explicitly resuming the recording, and retain any
// pending seek until metadata is ready and no seek is already in flight.
export function createPaperAudioSync(
  audio: TimedAudio,
  startedAtMs: number,
  listeningSeconds: number,
) {
  let pendingSeek = false;

  const requestSeek = () => {
    pendingSeek = true;
  };

  const sync = (seekToClock = false, nowMs = Date.now()): PaperAudioSyncResult => {
    const elapsed = Math.max(0, (nowMs - startedAtMs) / 1000);
    if (elapsed >= listeningSeconds) {
      audio.pause();
      pendingSeek = false;
      return {
        position: audio.currentTime,
        ended: true,
        sought: false,
        pendingSeek: false,
      };
    }

    if (seekToClock) {
      pendingSeek = true;
    }

    let sought = false;
    if (pendingSeek) {
      const metadataReady =
        Number.isFinite(audio.duration) &&
        audio.duration > 0 &&
        (audio.readyState === undefined || audio.readyState >= 1);
      if (metadataReady && !audio.seeking) {
        const target = Math.min(elapsed, audio.duration);
        if (Math.abs(audio.currentTime - target) > 2) {
          audio.currentTime = target;
          sought = true;
        }
        pendingSeek = false;
      }
    }

    return {
      position: audio.currentTime,
      ended: false,
      sought,
      pendingSeek,
    };
  };

  return { requestSeek, sync };
}

export function syncPaperAudio(
  audio: TimedAudio,
  startedAtMs: number,
  listeningSeconds: number,
  seekToClock = false,
  nowMs = Date.now(),
) {
  return createPaperAudioSync(audio, startedAtMs, listeningSeconds).sync(seekToClock, nowMs).position;
}

export async function beginExamAfterAudio(
  audio: Pick<HTMLMediaElement, "play"> | null,
  begin: () => Promise<string>,
) {
  if (audio) await audio.play();
  return begin();
}
