import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { apiFetch } from "@/api/client";
import { useMandarioAudio } from "@/audio/useMandarioAudio";

export type LessonAudioPrompt = { text: string; label?: string; role?: "female" | "male" };
type Request = { prompt: LessonAudioPrompt; controller: AbortController };
type Status = { prompt: LessonAudioPrompt; phase: "loading" | "ready" | "failed" };

function matches(a: LessonAudioPrompt, b: LessonAudioPrompt) {
  return a.text === b.text && (a.role ?? "female") === (b.role ?? "female");
}

// One owner for both inline speakers and the dock, from the first tap (not
// just after the recording URL arrives). A newer intent supersedes both.
export function useLessonPlayback(track: string, getToken: () => Promise<string | null>, activityKey: string) {
  const { play, stop, isPlaying } = useMandarioAudio();
  const current = useRef<Request | null>(null);
  const [status, setStatus] = useState<Status | null>(null);

  const cancel = useCallback((prompt?: LessonAudioPrompt) => {
    const previous = current.current;
    // An inline tap can update the dock text and start its new request before
    // React cleans up the old prompt. Never cancel the new request here.
    if (prompt && previous && !matches(previous.prompt, prompt)) return;
    current.current = null;
    previous?.controller.abort();
    stop();
    setStatus(null);
  }, [stop]);

  // Navigation to Revision may blur the screen without unmounting it.
  useFocusEffect(useCallback(() => cancel, [cancel, track, activityKey]));

  // The native owner can also be interrupted without a finish callback.
  useEffect(() => {
    if (!isPlaying || status?.phase !== "ready") return;
    const playing = current.current;
    return () => {
      if (current.current === playing) current.current = null;
    };
  }, [isPlaying, status]);

  async function start(prompt: LessonAudioPrompt, rate?: number, onStarted?: () => void) {
    if (current.current && matches(current.current.prompt, prompt)) return;
    if (current.current) cancel();
    const request = { prompt, controller: new AbortController() };
    current.current = request;
    setStatus({ prompt, phase: "loading" });
    const token = await getToken().catch(() => null);
    if (current.current !== request) return;
    const query = new URLSearchParams({ format: "url", text: prompt.text, role: prompt.role ?? "female", track });
    const recording = token
      ? await apiFetch<{ url?: string }>(`/api/learn/audio?${query}`, { token, signal: request.controller.signal }).catch(() => null)
      : null;
    if (current.current !== request) return;
    setStatus({ prompt, phase: "ready" });
    let counted = false;
    function finish(failed: boolean) {
      if (current.current !== request) return;
      current.current = null;
      setStatus(failed ? { prompt, phase: "failed" } : null);
    }
    try {
      await play({
        url: recording?.url, text: prompt.text, rate,
        onStarted: () => {
          if (current.current !== request || counted) return;
          counted = true;
          onStarted?.();
        },
        onError: () => finish(true),
        onFinished: () => finish(false),
      });
    } catch {
      finish(true);
    }
  }

  function phaseFor(prompt: LessonAudioPrompt) {
    if (!status || !matches(status.prompt, prompt)) return "idle";
    if (status.phase === "ready") return isPlaying ? "playing" : "idle";
    return status.phase;
  }

  return { start, cancel, phaseFor };
}

export type LessonPlayback = ReturnType<typeof useLessonPlayback>;
