import { useCallback, useEffect, useState } from "react";
import * as Speech from "expo-speech";
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import wordRecordings from "./word-recordings.json";
import { assetUrl } from "@/api/client";

type PlayOptions = {
  url?: string | null; text: string; rate?: number; headers?: Record<string, string>;
  onStarted?: () => void; onFinished?: () => void; onError?: () => void;
  recordingOnly?: boolean;
  onProgress?: (position: number, duration: number) => void;
  // Borrow a screen-owned useAudioPlayer for long-form audio. The screen owns
  // its source and volume; playback still participates in global interruption.
  transport?: AudioPlayer;
  // Short recordings can opt into the same controls without a borrowed player.
  allowPause?: boolean;
};
type PreparedClip = { uri: string; timer: ReturnType<typeof setTimeout>; player?: ReturnType<typeof createAudioPlayer> };
type Owner = {
  stop?: () => void; prepared?: PreparedClip;
  transport?: { togglePause?: () => void; changeRate?: (rate: number) => void; rate: number };
};

// Only public course recordings, never exam URLs, user recordings or signed links.
const courseClip = /^https:\/\/res\.cloudinary\.com\/[\w-]+\/video\/upload\/v\d+\/mandario\/course-audio\/(?:hsk-[1-6]\/)?[\w-]+\.mp3$/;

function takePrepared(owner: Owner, uri?: string) {
  const slot = owner.prepared;
  if (!slot || (uri != null && slot.uri !== uri)) return;
  owner.prepared = undefined;
  clearTimeout(slot.timer);
  const player = slot.player;
  if (!player) return;
  slot.player = undefined;
  if (slot.uri === uri && player.currentStatus?.playbackState !== "failed") return player;
  // remove unregisters the player; release also frees the unused native buffer.
  player.remove();
  player.release?.();
}

let activePlayback: (() => void) | undefined;
// Speech.stop clears the system-wide speech queue asynchronously. Starting a
// replacement before it resolves can overlap audio or stop the new utterance.
let speechStop: Promise<boolean> | undefined;

function interruptSpeech() {
  speechStop = Speech.stop().then(() => true, () => false);
}

export function stopMandarioAudio() {
  activePlayback?.();
}

export function useMandarioAudio(source?: "words") {
  const [playbackState, setPlaybackState] = useState<"idle" | "loading" | "playing" | "paused" | "speaking">("idle");
  const isPlaying = playbackState !== "idle" && playbackState !== "paused";
  const [owner] = useState<Owner>(() => ({}));

  const prepare = useCallback((uri: string) => {
    takePrepared(owner);
    if (!courseClip.test(uri)) return;
    // Let fast swipes settle. Creating a player primes the source without
    // changing the audio session or rate (a positive rate can start iOS).
    const slot: PreparedClip = {
      uri,
      timer: setTimeout(() => {
        if (owner.prepared !== slot) return;
        try { slot.player = createAudioPlayer({ uri }); }
        catch { owner.prepared = undefined; } // A tap still uses the regular path.
      }, 180),
    };
    owner.prepared = slot;
    return () => { if (owner.prepared === slot) takePrepared(owner); };
  }, [owner]);

  const stop = useCallback(() => owner.stop?.(), [owner]);
  const togglePause = useCallback(() => {
    const toggle = owner.transport?.togglePause;
    if (!toggle) return false;
    toggle();
    return true;
  }, [owner]);
  const changeRate = useCallback((rate: number) => {
    if (!owner.transport) return;
    owner.transport.rate = rate;
    owner.transport.changeRate?.(rate);
  }, [owner]);
  useEffect(() => () => { takePrepared(owner); stop(); }, [owner, stop]);

  const play = useCallback(async ({ url, text, rate, headers, onStarted, onFinished, onError, onProgress, recordingOnly, transport, allowPause }: PlayOptions) => {
    stopMandarioAudio();
    const controls: Owner["transport"] = transport || allowPause ? { rate: rate ?? 1 } : undefined;
    owner.transport = controls;
    setPlaybackState("loading");

    const release = (cleanup: (ended: boolean) => void) => {
      const finish = (ended = false) => {
        if (activePlayback !== finish) return;
        activePlayback = undefined;
        owner.stop = undefined;
        owner.transport = undefined;
        setPlaybackState("idle");
        cleanup(ended);
      };
      owner.stop = finish;
      activePlayback = finish;
      return finish;
    };

    // Expo's default iOS audio session respects the ringer switch. Configure
    // audible playback on demand, without recording or background audio.
    const pending = release(() => {});
    if (speechStop) {
      const stopped = await speechStop;
      if (activePlayback !== pending) return;
      if (!stopped) {
        // Fail closed and retry the stop before allowing a later replay.
        interruptSpeech();
        pending();
        onError?.();
        return;
      }
      speechStop = undefined;
    }
    try {
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: false,
        shouldPlayInBackground: false,
      });
    } catch {
      if (activePlayback === pending) {
        pending();
        onError?.();
      }
      return;
    }
    // Stop, unmount, or another play may have won while configuring iOS.
    if (activePlayback !== pending) return;

    let started = false;
    const reportStart = () => {
      if (started) return;
      started = true;
      onStarted?.();
    };

    function speak() {
      // A synthesized fallback has no seek or gain control. Never unexpectedly
      // speak over a muted recording, or report speech as measured playback.
      if (recordingOnly || transport || !text.trim()) {
        stop();
        setPlaybackState("idle");
        onError?.();
        return;
      }
      const finish = release(ended => { if (!ended) interruptSpeech(); });
      owner.transport = undefined;
      setPlaybackState("speaking");
      Speech.speak(text, {
        language: "zh-CN",
        rate: controls?.rate ?? rate ?? 0.92,
        onStart: () => { if (activePlayback === finish) reportStart(); },
        onDone: () => {
          if (activePlayback !== finish) return;
          finish(true);
          onFinished?.();
        },
        onStopped: () => finish(true),
        onError: () => {
          if (activePlayback !== finish) return;
          finish(true);
          onError?.();
        },
      });
    }

    if (!url && source === "words" && !headers && !transport) {
      const word = text.trim();
      if (Object.hasOwn(wordRecordings, word)) url = wordRecordings[word as keyof typeof wordRecordings];
    }
    if (!url) return speak();
    let abortRecording = pending;
    try {
      const uri = /^(?:file|content):/.test(url) ? url : assetUrl(url);
      const player = transport ?? takePrepared(owner, headers ? undefined : uri) ?? createAudioPlayer({ uri, headers });
      let subscription: { remove(): void } | undefined;
      let timeout: ReturnType<typeof setTimeout> | undefined;
      let playbackRequested = false;
      let paused = false;
      const finish = release(ended => {
        clearTimeout(timeout);
        subscription?.remove();
        // remove() only unregisters the native player. Stop even a buffering
        // clip before releasing it, or it may keep playing until GC.
        try {
          if (playbackRequested && !ended) player.pause();
        } finally {
          if (!transport) player.remove();
        }
      });
      abortRecording = finish;
      const fallback = () => {
        if (activePlayback !== finish) return;
        finish();
        speak();
      };
      timeout = setTimeout(fallback, 15_000);
      if (transport && player.duration > 0 && player.currentTime >= player.duration - 0.001) {
        await player.seekTo(0, 0, 0);
        if (activePlayback !== finish) return;
      }
      subscription = player.addListener("playbackStatusUpdate", (status) => {
        if (activePlayback !== finish || paused) return;
        if (status.playbackState === "failed") return fallback();
        if (status.playing && !status.isBuffering) {
          clearTimeout(timeout);
          timeout = undefined;
          if (!started) setPlaybackState("playing");
          reportStart();
        } else if (!status.didJustFinish) {
          timeout ??= setTimeout(fallback, 15_000);
        }
        if (activePlayback !== finish) return;
        // Buffered callbacks can arrive after a seek. For a retained player,
        // sample its live head, not a position captured before the jump.
        if (transport) {
          if (status.didJustFinish && player.currentTime < player.duration - 0.05) return;
          if (status.playing && !status.isBuffering && player.playing) onProgress?.(player.currentTime, player.duration);
        } else if (status.playing || status.didJustFinish) onProgress?.(status.currentTime, status.duration);
        if (status.didJustFinish && activePlayback === finish) { finish(true); onFinished?.(); }
      });
      const start = () => {
        playbackRequested = true;
        player.setPlaybackRate(controls?.rate ?? rate ?? 1);
        if (activePlayback === finish) player.play();
      };
      if (controls) {
        controls.togglePause = () => {
          try {
            paused = !paused;
            setPlaybackState(paused ? "paused" : "playing");
            if (paused) {
              clearTimeout(timeout);
              timeout = undefined;
              player.pause();
            } else {
              timeout = setTimeout(fallback, 15_000);
              start();
            }
          } catch { fallback(); }
        };
        // A positive rate can itself start AVPlayer on iOS. A paused player
        // picks up the new rate on resume instead.
        controls.changeRate = next => {
          if (paused) return;
          try { player.setPlaybackRate(next); } catch { fallback(); }
        };
      }
      start();
    } catch {
      if (activePlayback !== abortRecording) return;
      abortRecording();
      speak();
    }
  }, [owner, stop, source]);

  return { play, stop, isPlaying, playbackState, prepare, togglePause, changeRate };
}
