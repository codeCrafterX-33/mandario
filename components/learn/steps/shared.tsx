"use client";

import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Volume2 } from "lucide-react";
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
  const [mobile, setMobile] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const panelId = useId();
  const minimizeButton = useRef<HTMLButtonElement>(null);
  const reopenButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const query = window.matchMedia('(max-width: 650px)');
    const update = () => setMobile(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  function toggleMinimized(next: boolean) {
    setMinimized(next);
    requestAnimationFrame(() => {
      (next ? reopenButton : minimizeButton).current?.focus({ preventScroll: true });
    });
  }

  // Keep the player mounted while collapsed so audio, speed and counts survive.
  const panel = (
    <div className="learn-voice" id={panelId} inert={mobile && minimized} aria-hidden={mobile && minimized ? true : undefined}>
      {mobile && <div className="learn-voice-heading">
        <span>Mandarin audio</span>
        <button ref={minimizeButton} type="button" className="learn-voice-minimize"
          aria-label="Minimize audio player" aria-controls={panelId} aria-expanded={!minimized}
          onClick={() => toggleMinimized(true)}>
          <ChevronDown size={20} aria-hidden="true" />
        </button>
      </div>}
      <AudioPromptPlayer audioUrl={audioUrl} speechText={text} label={label} />
      <small>
        {audioUrl
          ? "Listen to the Mandarin, then say it aloud"
          : "Practice voice · listen, then say it aloud"}
      </small>
    </div>
  );

  // A portal keeps the corner button anchored to the viewport even inside
  // animated lesson panels. Desktop retains the existing inline player.
  return mobile ? createPortal(
    <div className={`learn-mobile-audio${minimized ? ' is-minimized' : ''}`}>
      {panel}
      <button ref={reopenButton} type="button" className="learn-voice-reopen"
        aria-label="Open audio player" aria-controls={panelId} aria-expanded={!minimized}
        aria-hidden={!minimized ? true : undefined} tabIndex={minimized ? 0 : -1}
        onClick={() => toggleMinimized(false)}>
        <Volume2 size={24} aria-hidden="true" />
      </button>
    </div>, document.body,
  ) : panel;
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
