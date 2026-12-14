import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { deleteAsync } from "expo-file-system";
import { stopMandarioAudio, useMandarioAudio } from "@/audio/useMandarioAudio";
import { FONTS, PAPER_THEME, RADII, SPACING } from "@/theme/tokens";

// Recording mode belongs to the audio session, not an individual recorder.
let modeOwner: symbol | undefined;
async function restorePlayback(owner: symbol) {
  if (modeOwner !== owner) return;
  modeOwner = undefined;
  await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
}

function discard(uri?: string) {
  if (uri) void deleteAsync(uri, { idempotent: true }).catch(() => {});
}

export function LocalRecorder({ modelUrl, modelText, rate, onRecordingChange, onRecorded }: {
  modelUrl?: string; modelText: string; rate?: number; onRecordingChange: (active: boolean) => void; onRecorded?: () => void;
}) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 250);
  const { play, stop: stopPlayback } = useMandarioAudio();
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uri, setUri] = useState<string>();
  const [error, setError] = useState("");
  const recordedCallback = useRef(onRecorded);
  recordedCallback.current = onRecorded;
  const saved = useRef<string | undefined>(undefined);
  const mounted = useRef(true);
  const generation = useRef(0);
  const hasRecorded = useRef(false);
  const owner = useRef(Symbol("speaking practice"));
  const starting = useRef(false);
  const active = useRef(false);
  const draft = useRef<string | undefined>(undefined);
  const finishing = useRef(false);
  useEffect(() => { onRecordingChange(recording || busy); }, [recording, busy, onRecordingChange]);
  useEffect(() => () => onRecordingChange(false), [onRecordingChange]);

  const finish = useCallback(async () => {
    if (!mounted.current || !active.current || finishing.current) return;
    finishing.current = true;
    const current = generation.current;
    try {
      await recorder.stop();
      // Navigation can release the native object while stop() is in flight.
      if (!mounted.current || current !== generation.current) return;
      const take = draft.current;
      if (take) {
        if (saved.current !== take) discard(saved.current);
        saved.current = take;
        draft.current = undefined;
        setUri(take);
        recordedCallback.current?.();
      }
    } catch {
      if (mounted.current) setError("Couldn’t finish the recording.");
    } finally {
      await restorePlayback(owner.current);
      finishing.current = false;
      active.current = false;
      hasRecorded.current = false;
      if (mounted.current) { setRecording(false); setBusy(false); }
    }
  }, [recorder]);

  useEffect(() => {
    mounted.current = true;
    const listener = AppState.addEventListener("change", (status) => {
      if (status !== "background" || !mounted.current) return;
      stopPlayback();
      if (active.current) void finish();
      else generation.current += 1;
    });
    return () => {
      mounted.current = false;
      generation.current += 1;
      listener.remove();
      stopPlayback();
      // useAudioRecorder has already stopped/released its native object.
      // Only consult JS-owned state here, including the in-flight take.
      active.current = false;
      void restorePlayback(owner.current);
      if (draft.current !== saved.current) discard(draft.current);
      discard(saved.current);
      saved.current = draft.current = undefined;
    };
  }, [finish, stopPlayback]);

  useEffect(() => {
    if (state.isRecording) hasRecorded.current = true;
    if (recording && !state.isRecording && hasRecorded.current) {
      hasRecorded.current = false;
      void finish();
    }
  }, [finish, recording, state.isRecording]);

  useEffect(() => {
    if (!recording) return;
    const limit = setTimeout(() => void finish(), 60_000);
    return () => clearTimeout(limit);
  }, [finish, recording]);

  async function record() {
    if (!mounted.current || starting.current || active.current || busy || recording) return;
    starting.current = true;
    const request = ++generation.current;
    setBusy(true);
    setError("");
    stopMandarioAudio();
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!mounted.current || request !== generation.current) return;
      if (!permission.granted) { setError("Allow microphone access to record your response."); return; }
      modeOwner = owner.current;
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      if (!mounted.current || request !== generation.current) return;
      await recorder.prepareToRecordAsync();
      if (!mounted.current) return;
      const path = recorder.uri;
      if (draft.current !== path && draft.current !== saved.current) discard(draft.current);
      draft.current = path || undefined;
      if (request !== generation.current) {
        await recorder.stop().catch(() => {});
        return;
      }
      recorder.record();
      if (!recorder.isRecording) throw new Error("Recording did not start");
      active.current = true;
      setRecording(true);
    } catch {
      if (mounted.current && request === generation.current) setError("The microphone couldn’t start. Please try again.");
    } finally {
      if (!active.current) await restorePlayback(owner.current);
      starting.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return (
    <View style={styles.recorder}>
      <Text style={styles.title}>Speaking Practice</Text>
      <Text style={styles.helper}>Record up to 60 seconds and listen back on this device.</Text>
      <View style={styles.controls}>
        <Pressable accessibilityRole="button" style={styles.button} disabled={busy} onPress={() => void (recording ? finish() : record())}>
          <Text style={styles.label}>{recording ? `Stop · ${Math.floor(state.durationMillis / 1000)}s` : uri ? "Record again" : "Record my response"}</Text>
        </Pressable>
        {!recording && !busy && <Pressable accessibilityRole="button" style={styles.button} onPress={() => play({ url: modelUrl, text: modelText, rate })}>
          <Text style={styles.label}>Play example</Text>
        </Pressable>}
        {!recording && !busy && !!uri && <Pressable accessibilityRole="button" style={styles.button} onPress={() =>
          play({ url: modelUrl, text: modelText, rate, onFinished: () => play({ url: uri, text: "", onError: () => setError("Couldn’t play your recording. Try recording again.") }) })}>
          <Text style={styles.label}>Compare example → me</Text>
        </Pressable>}
        {!recording && !busy && !!uri && <Pressable accessibilityRole="button" style={styles.button} onPress={() => play({ url: uri, text: "", onError: () => setError("Couldn’t play your recording. Try recording again.") })}>
          <Text style={styles.label}>Play my recording</Text>
        </Pressable>}
      </View>
      {!!error && <Text accessibilityLiveRegion="polite" style={styles.helper}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  recorder: { borderTopWidth: 1, borderColor: PAPER_THEME.border, paddingTop: SPACING.md, gap: 8 },
  title: { fontFamily: FONTS.serif, fontSize: 24, color: PAPER_THEME.ink },
  helper: { fontFamily: FONTS.outfit, color: PAPER_THEME.muted },
  controls: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  button: { padding: 10, borderWidth: 1, borderColor: PAPER_THEME.borderStrong, borderRadius: RADII.pill },
  label: { fontFamily: FONTS.outfitSemiBold, color: PAPER_THEME.ink },
});
