"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

export function HskStudyScene({ level = 2 }: { level?: 1 | 2 | 3 | 4 | 5 | 6 }) {
  const hasWideArt = level !== 2;
  const poster = level === 6 ? "/images/mandario/hsk-6-listening-exam-poster.webp" : level === 5 ? "/images/mandario/hsk-5-calligraphy-poster.webp" : level === 4 ? "/images/mandario/hsk-4-garden-poster.webp" : level === 3 ? "/images/mandario/hsk-3-library-poster.webp" : "/images/mandario/hsk-1-coffee-poster.webp";
  const videoSrc = level === 1 ? "/videos/hsk-1-coffee-loop.mp4" : level === 3 ? "/videos/hsk-3-library-loop.mp4" : level === 4 ? "/videos/hsk-4-garden-loop.mp4" : level === 5 ? "/videos/hsk-5-calligraphy-loop.mp4" : level === 6 ? "/videos/hsk-6-listening-exam-loop.mp4" : undefined;
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [videoFailed, setVideoFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !videoSrc) return;
    let visible = false;
    const sync = () => {
      if (visible && !document.hidden && !paused && !reducedMotion) {
        void video.play().catch(() => setPaused(true));
      } else video.pause();
    };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    observer.observe(video);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      video.pause();
    };
  }, [level, videoSrc, paused, reducedMotion, videoFailed]);

  return <div className={`hsk-study-scene${paused ? " is-paused" : ""}`}>
    <div className={`hsk-study-art${level === 4 ? " hsk-garden-art" : level === 5 ? " hsk-calligraphy-art" : hasWideArt ? " hsk-video-art" : ""}`} aria-hidden="true">
      <Image unoptimized loading="eager" src={hasWideArt ? poster : "/images/mandario/hsk-2-study-scene.webp"} alt="" width={level === 6 ? 1280 : level === 4 || level === 5 ? 1672 : 1536} height={level === 6 ? 720 : level === 4 || level === 5 ? 940 : 1024} fetchPriority="high" />
      {level === 4 ? <><span className="hsk-garden-light" /><span className="hsk-garden-petal petal-one" /><span className="hsk-garden-petal petal-two" /><span className="hsk-garden-petal petal-three" /></> : null}
      {videoSrc && !reducedMotion && !videoFailed ? <video
        ref={videoRef}
        className="hsk-study-video"
        src={videoSrc}
        poster={poster}
        width={1920} height={1080} muted loop playsInline preload="metadata"
        onError={() => setVideoFailed(true)}
      /> : null}
      {level === 2 ? <svg className="hsk-study-steam" viewBox="0 0 1536 1024" fill="none">
        <g stroke="#95745e" strokeWidth="7" strokeLinecap="round">
          <path d="M1340 770 C1320 745 1356 726 1338 696 C1328 678 1336 662 1347 650" />
          <path d="M1370 768 C1393 740 1354 720 1373 692 C1383 677 1382 661 1374 649" />
          <path d="M1355 768 C1340 748 1370 729 1356 708 C1347 695 1354 680 1360 672" />
        </g>
      </svg> : null}
      {level === 2 ? <svg className="hsk-study-cloud" viewBox="0 0 1536 1024" fill="none">
        <g fill="#f9f4e9" opacity=".8">
          <path d="M945 190 C928 190 927 171 944 168 C945 150 970 146 982 159 C996 147 1016 156 1017 169 C1041 164 1050 189 1028 192 Z" />
        </g>
      </svg> : null}
      <span className="hsk-study-mote mote-one" /><span className="hsk-study-mote mote-two" /><span className="hsk-study-mote mote-three" />
    </div>
    {!reducedMotion && (level === 2 || level === 4 || level === 5 || (Boolean(videoSrc) && !videoFailed)) ? <button type="button" className="hsk-study-motion" aria-label={paused ? "Play background animation" : "Pause background animation"} onClick={() => setPaused(value => !value)}>
      {paused ? <Play size={13} /> : <Pause size={13} />}<span>{paused ? "Play motion" : "Pause motion"}</span>
    </button> : null}
  </div>;
}
