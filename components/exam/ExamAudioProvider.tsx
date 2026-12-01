"use client";

import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode, type RefObject } from "react";

const ExamAudioContext = createContext<{
  audioRef: RefObject<HTMLAudioElement | null>;
  prepareAudio: (src: string) => HTMLAudioElement | null;
  stopAudio: () => void;
} | null>(null);

export function ExamAudioProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const prepareAudio = useCallback((src: string) => {
    const audio = audioRef.current;
    if (audio) {
      if (audio.getAttribute("src") !== src) {
        audio.src = src;
        audio.load();
      } else if (audio.error) {
        audio.load();
      }
    }
    return audio;
  }, []);
  const stopAudio = useCallback(() => {
    audioRef.current?.pause();
  }, []);
  useEffect(() => {
    const audio = audioRef.current;
    return () => audio?.pause();
  }, []);
  return <ExamAudioContext.Provider value={{ audioRef, prepareAudio, stopAudio }}>
    <audio ref={audioRef} preload="auto" />
    {children}
  </ExamAudioContext.Provider>;
}

export function useOptionalExamAudio() {
  return useContext(ExamAudioContext);
}

export function useExamAudio() {
  const context = useContext(ExamAudioContext);
  if (!context) throw new Error("Exam audio requires ExamAudioProvider.");
  return context;
}
