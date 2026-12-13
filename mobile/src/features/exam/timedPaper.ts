import type { AudioPlayer, AudioStatus } from "expo-audio";

const timeoutMs = 15_000;
export const examMode = { playsInSilentMode: true, allowsRecording: false, shouldPlayInBackground: false };

export function paperSource(path: string, token: string | null, assetUrl: (path: string) => string) {
  if (!token || !path.startsWith("/api/exam-media/")) throw new Error("Exam audio unavailable.");
  return { uri: assetUrl(path), headers: { Authorization: `Bearer ${token}` } };
}

export function releasePlayer(player?: AudioPlayer) {
  if (!player) return;
  player.pause();
  player.remove();
}

// Expo's play() returns void, including while buffering. Don't create the
// server attempt until the native playhead actually advances.
export function beginPlayback(player: AudioPlayer, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const finish = (started: boolean) => {
      clearTimeout(timeout);
      signal.removeEventListener("abort", fail);
      subscription.remove();
      if (started) resolve();
      else reject(new Error("Audio could not start."));
    };
    const fail = () => finish(false);
    const subscription = player.addListener("playbackStatusUpdate", (status) => {
      if (status.playbackState === "failed" || status.didJustFinish) fail();
      else if (status.isLoaded && status.playing && !status.isBuffering && status.currentTime > 0) finish(true);
    });
    const timeout = setTimeout(fail, timeoutMs);
    signal.addEventListener("abort", fail);
    if (signal.aborted) return fail();
    try { player.play(); } catch { fail(); }
  });
}

// Only the matching newly created attempt may keep playing across navigation.
// Release even when navigation or the initial paper request never completes.
let pending: { id: string; path: string; player: AudioPlayer; timeout: ReturnType<typeof setTimeout> } | undefined;

export function takePlayback(id: string, path?: string) {
  if (!pending || pending.id !== id) return;
  const handoff = pending;
  pending = undefined;
  clearTimeout(handoff.timeout);
  if (path === handoff.path) return handoff.player;
  releasePlayer(handoff.player);
}

export function offerPlayback(id: string, path: string, player: AudioPlayer) {
  if (pending) takePlayback(pending.id);
  pending = { id, path, player, timeout: setTimeout(() => takePlayback(id), timeoutMs) };
}

export type PlaybackState = "loading" | "playing" | "ended" | "unavailable";

// On a resume, wait for duration metadata before seeking. Sample the clock
// once at readiness; a later buffer event must not replay or skip a sentence.
export function followPaper(
  player: AudioPlayer,
  continuing: boolean,
  elapsedSeconds: () => number,
  listeningSeconds: number,
  report: (state: PlaybackState) => void,
) {
  let disposed = false;
  let aligned = false;
  let started = false;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    clearTimeout(timeout);
    subscription.remove();
    releasePlayer(player);
  };
  const end = (state: "unavailable" | "ended") => {
    if (disposed) return;
    dispose();
    report(state);
  };
  const loading = () => {
    report("loading");
    timeout ??= setTimeout(() => end("unavailable"), timeoutMs);
  };
  const update = async (status: AudioStatus) => {
    if (disposed) return;
    if (status.playbackState === "failed") return end("unavailable");
    if (status.didJustFinish || status.playbackState === "ended") return end("ended");
    if (!aligned) {
      if (!status.isLoaded || !Number.isFinite(status.duration) || status.duration <= 0) return;
      const elapsed = Math.max(0, elapsedSeconds());
      const limit = Math.min(status.duration, listeningSeconds);
      if (elapsed >= limit) return end("ended");
      aligned = true;
      if (!continuing || !status.playing || Math.abs(status.currentTime - elapsed) > 2) {
        try {
          if (continuing) player.pause();
          await player.seekTo(elapsed, 0, 0);
          if (disposed) return;
          if (elapsedSeconds() >= limit) return end("ended");
          player.play();
        } catch { end("unavailable"); }
        return;
      }
    }
    if (status.playing && !status.isBuffering) {
      clearTimeout(timeout);
      timeout = undefined;
      started = true;
      report("playing");
    } else if (started && !status.isBuffering) {
      end("unavailable");
    } else {
      loading();
    }
  };
  const subscription = player.addListener("playbackStatusUpdate", update);
  loading();
  void update(player.currentStatus);
  return dispose;
}
