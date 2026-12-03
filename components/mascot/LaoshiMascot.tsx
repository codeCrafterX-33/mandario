"use client";

import { useEffect, useState } from "react";
import "./laoshi-mascot.css";

export type LaoshiMascotMood = "clap" | "tip" | "strict";
export type LaoshiMascotSize = "xs" | "sm" | "md" | "lg";

const CLAP_FRAMES = [
  "/images/mascot/laoshi-clap-1.webp",
  "/images/mascot/laoshi-clap-2.webp",
  "/images/mascot/laoshi-clap-3.webp",
  "/images/mascot/laoshi-clap-4.webp",
] as const;

const CLAP_SEQUENCE = [0, 1, 2, 1, 0, 3] as const;
const FRAME_MS = 240;

const SINGLE_MOOD_SRC: Record<Exclude<LaoshiMascotMood, "clap">, string> = {
  tip: "/images/mascot/laoshi-tip.webp",
  strict: "/images/mascot/laoshi-strict.webp",
};

export function LaoshiMascot({
  size = "md",
  mood = "clap",
  label,
  className,
}: {
  size?: LaoshiMascotSize;
  mood?: LaoshiMascotMood;
  label?: string;
  className?: string;
}) {
  const [seqIndex, setSeqIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (reducedMotion || mood !== "clap") return;
    const timer = window.setInterval(() => {
      setSeqIndex((prev) => (prev + 1) % CLAP_SEQUENCE.length);
    }, FRAME_MS);
    return () => window.clearInterval(timer);
  }, [reducedMotion, mood]);

  const activeFrame = reducedMotion ? 1 : CLAP_SEQUENCE[seqIndex];
  const decorative = !label;

  return (
    <div
      className={`laoshi-mascot laoshi-mascot-${size}${className ? ` ${className}` : ""}`}
      role={decorative ? undefined : "img"}
      aria-label={label}
      aria-hidden={decorative ? true : undefined}
    >
      <span className="laoshi-mascot-shadow" aria-hidden="true" />
      {mood === "clap" ? (
        <>
          <span className="laoshi-mascot-sparkle laoshi-mascot-sparkle-1" aria-hidden="true" />
          <span className="laoshi-mascot-sparkle laoshi-mascot-sparkle-2" aria-hidden="true" />
          <span className="laoshi-mascot-sparkle laoshi-mascot-sparkle-3" aria-hidden="true" />
          <span className="laoshi-mascot-sparkle laoshi-mascot-sparkle-4" aria-hidden="true" />
          <div className="laoshi-mascot-stage">
            {CLAP_FRAMES.map((src, idx) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={src}
                src={src}
                alt=""
                width={384}
                height={384}
                decoding="async"
                className={`laoshi-mascot-frame${
                  activeFrame === idx ? " laoshi-mascot-frame-active" : ""
                }`}
              />
            ))}
          </div>
        </>
      ) : (
        <div className={mood === "tip" ? "laoshi-tip-stage" : "laoshi-strict-stage"}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={SINGLE_MOOD_SRC[mood]}
            alt=""
            width={384}
            height={384}
            decoding="async"
            className="laoshi-mascot-frame laoshi-mascot-frame-active"
          />
        </div>
      )}
    </div>
  );
}
