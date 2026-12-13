import { useCallback, useEffect, useState } from "react";
import * as Speech from "expo-speech";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import { assetUrl } from "@/api/client";

type PlayOptions = { url?: string | null; text: string; rate?: number; headers?: Record<string, string>; onStarted?: () => void; onFinished?: () => void; onError?: () => void; onProgress?: (position: number, duration: number) => void };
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

export function useMandarioAudio() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [owner] = useState(() => ({ stop: undefined as (() => void) | undefined }));

  const stop = useCallback(() => owner.stop?.(), [owner]);
  useEffect(() => stop, [stop]);

  const play = useCallback(async ({ url, text, rate, headers, onStarted, onFinished, onError, onProgress }: PlayOptions) => {
    stopMandarioAudio();
    setIsPlaying(true);

    const release = (cleanup: (ended: boolean) => void) => {
      const finish = (ended = false) => {
        if (activePlayback !== finish) return;
        activePlayback = undefined;
        owner.stop = undefined;
        setIsPlaying(false);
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
      if (!text.trim()) {
        stop();
        setIsPlaying(false);
        onError?.();
        return;
      }
      const finish = release(ended => { if (!ended) interruptSpeech(); });
      setIsPlaying(true);
      Speech.speak(text, {
        language: "zh-CN",
        rate: rate ?? 0.92,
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

    if (!url) return speak();
    let abortRecording = pending;
    try {
      const player = createAudioPlayer({ uri: /^(?:file|content):/.test(url) ? url : assetUrl(url), headers });
      let subscription: { remove(): void } | undefined;
      let timeout: ReturnType<typeof setTimeout> | undefined;
      let playbackRequested = false;
      const finish = release(ended => {
        clearTimeout(timeout);
        subscription?.remove();
        // remove() only unregisters the native player. Stop even a buffering
        // clip before releasing it, or it may keep playing until GC.
        try {
          if (playbackRequested && !ended) player.pause();
        } finally {
          player.remove();
        }
      });
      abortRecording = finish;
      const fallback = () => {
        if (activePlayback !== finish) return;
        finish();
        speak();
      };
      timeout = setTimeout(fallback, 15_000);
      subscription = player.addListener("playbackStatusUpdate", (status) => {
        if (activePlayback !== finish) return;
        if (status.playbackState === "failed") return fallback();
        if (status.playing && !status.isBuffering) {
          clearTimeout(timeout);
          timeout = undefined;
          reportStart();
        } else if (!status.didJustFinish) {
          timeout ??= setTimeout(fallback, 15_000);
        }
        if (activePlayback !== finish) return;
        if (status.playing || status.didJustFinish) onProgress?.(status.currentTime, status.duration);
        if (status.didJustFinish && activePlayback === finish) { finish(true); onFinished?.(); }
      });
      // Setting a positive rate can itself start AVPlayer on iOS.
      playbackRequested = true;
      player.setPlaybackRate(rate ?? 1);
      if (activePlayback === finish) player.play();
    } catch {
      if (activePlayback !== abortRecording) return;
      abortRecording();
      speak();
    }
  }, [owner, stop]);

  return { play, stop, isPlaying };
}
