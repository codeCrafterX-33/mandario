"use client";

import { createContext, useContext } from "react";
import { AudioPromptPlayer } from "@/components/exam/AudioPromptPlayer";
import {
  annotateChineseWithPinyin,
  splitPinyinTokens,
} from "@/lib/chinese-tones";
import { CourseTrackId } from "@/lib/chinese-course";
import { CourseVoiceRole, resolveCourseAudioUrl } from "@/lib/course-audio";

const PinyinContext = createContext<boolean>(true);
const TrackContext = createContext<CourseTrackId>("elementary-1");

export function PinyinProvider({
  showPinyin,
  trackId = "elementary-1",
  children,
}: {
  showPinyin: boolean;
  trackId?: CourseTrackId;
  children: React.ReactNode;
}) {
  return (
    <TrackContext.Provider value={trackId}>
      <PinyinContext.Provider value={showPinyin}>
        {children}
      </PinyinContext.Provider>
    </TrackContext.Provider>
  );
}

export function useShowPinyin(): boolean {
  return useContext(PinyinContext);
}

export function useCourseTrackId(): CourseTrackId {
  return useContext(TrackContext);
}

export function Voice({
  text,
  label = "Hear it in Chinese",
  role = "female",
}: {
  text: string;
  label?: string;
  role?: CourseVoiceRole;
}) {
  const trackId = useCourseTrackId();
  const audioUrl = resolveCourseAudioUrl(text, role, trackId);
  return (
    <div className="learn-voice">
      <AudioPromptPlayer audioUrl={audioUrl} speechText={text} label={label} />
      <small>
        {audioUrl
          ? "Neural Mandarin audio · listen, then say it aloud"
          : "Practice voice · listen, then say it aloud"}
      </small>
    </div>
  );
}

export function TonePinyin({
  text,
  colored = true,
  className,
  forceShow = false,
}: {
  text: string;
  colored?: boolean;
  className?: string;
  forceShow?: boolean;
}) {
  const globalShow = useShowPinyin();
  if (!forceShow && !globalShow) return null;
  if (!colored) return <span className={className}>{text}</span>;
  const tokens = splitPinyinTokens(text);
  return (
    <span className={className}>
      {tokens.map((tok, i) =>
        tok.tone ? (
          <span key={i} className={`learn-tone-${tok.tone}`}>
            {tok.text}
          </span>
        ) : (
          <span key={i}>{tok.text}</span>
        ),
      )}
    </span>
  );
}

export function RubyText({
  text,
  pinyin,
  colored = true,
  forceShow = false,
  showPinyin,
}: {
  text: string;
  pinyin?: string;
  colored?: boolean;
  forceShow?: boolean;
  showPinyin?: boolean;
}) {
  const globalShow = useShowPinyin();
  const show = showPinyin ?? (forceShow || globalShow);
  if (!show || !/[\u4e00-\u9fff]/.test(text)) {
    return <>{text}</>;
  }

  const segments = annotateChineseWithPinyin(text, pinyin);
  return (
    <>
      {segments.map((seg, i) =>
        seg.pinyin ? (
          <ruby key={i} className="learn-ruby">
            {seg.char}
            <rp>(</rp>
            <rt className={colored && seg.tone ? `learn-tone-${seg.tone}` : undefined}>
              {seg.pinyin}
            </rt>
            <rp>)</rp>
          </ruby>
        ) : (
          <span key={i}>{seg.char}</span>
        ),
      )}
    </>
  );
}

export function ToneLegend() {
  const showPinyin = useShowPinyin();
  if (!showPinyin) return null;
  return (
    <div className="learn-tone-legend" aria-label="Mandarin tone color key">
      <span className="learn-tone-1">● 1st flat</span>
      <span className="learn-tone-2">● 2nd rising</span>
      <span className="learn-tone-3">● 3rd dipping</span>
      <span className="learn-tone-4">● 4th falling</span>
      <span className="learn-tone-5">● neutral</span>
    </div>
  );
}
