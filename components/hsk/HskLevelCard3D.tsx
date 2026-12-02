"use client";

import { useRef } from "react";
import Link from "next/link";
import { HskLevelArt } from "./HskLevelArt";

export type HskLevelCardData = {
  level: number;
  name: string;
  hanzi: string;
  tier: string;
  code: string;
  words: string;
  cefr: string;
  href: string;
};

type HskLevelCard3DProps = {
  card: HskLevelCardData;
  index: number;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
};

const THICKNESS_SLICES = [-2.2, 0, 2.2] as const;

export function HskLevelCard3D({ card, onClick }: HskLevelCard3DProps) {
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const body = bodyRef.current;
    if (!body) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width);
    const py = (e.clientY - rect.top) / Math.max(1, rect.height);
    const rx = (0.5 - py) * 20;
    const ry = (px - 0.5) * 22;

    body.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
    body.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
    body.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
    body.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
  };

  const handleMouseLeave = () => {
    const body = bodyRef.current;
    if (!body) return;
    body.style.setProperty("--rx", "0deg");
    body.style.setProperty("--ry", "0deg");
    body.style.setProperty("--gx", "50%");
    body.style.setProperty("--gy", "30%");
  };

  return (
    <Link
      className="novu-card-3d"
      draggable={false}
      href={card.href}
      onClick={onClick}
      onMouseLeave={handleMouseLeave}
      onMouseMove={handleMouseMove}
    prefetch={false}>
      <div className="novu-card-3d-body" ref={bodyRef}>
        {THICKNESS_SLICES.map((zOffset, sliceIdx) => {
          const isFront = sliceIdx === THICKNESS_SLICES.length - 1;
          if (!isFront) {
            return (
              <div
                aria-hidden="true"
                className="novu-card-3d-slice"
                key={sliceIdx}
                style={{ transform: `translateZ(${zOffset}px)` }}
              />
            );
          }

          return (
            <div
              className="novu-card-3d-face"
              key={sliceIdx}
              style={{ transform: `translateZ(${zOffset}px)` }}
            >
              <div className="novu-card-3d-art-svg">
                <HskLevelArt level={card.level} />
              </div>
              <div className="novu-card-3d-scrim" />
              <div className="novu-card-3d-glare" />

              <div className="novu-card-3d-content">
                <div className="novu-card-3d-top">
                  <span className="novu-card-3d-badge">
                    <i />
                    {card.code} · {card.hanzi}
                  </span>

                  <svg
                    aria-label="Mandario"
                    className="novu-card-3d-brand"
                    fill="none"
                    viewBox="0 0 184 26"
                  >
                    <text
                      fill="currentColor"
                      fontFamily="Archivo, sans-serif"
                      fontSize="19"
                      fontWeight="900"
                      letterSpacing="0.16em"
                      x="0"
                      y="20"
                    >
                      MANDARI
                    </text>
                    <circle cx="170" cy="13" fill="currentColor" r="8.5" />
                  </svg>
                </div>

                <div className="novu-card-3d-mid">
                  <div className="novu-card-3d-title">{card.name}</div>
                  <div className="novu-card-3d-tier">{card.tier}</div>
                </div>

                <div className="novu-card-3d-bottom">
                  <div className="novu-card-3d-meta">
                    <span>{card.words}</span>
                    <span className="novu-card-3d-dot">•</span>
                    <span>{card.cefr}</span>
                  </div>

                  <div className="novu-card-3d-right">
                    <div aria-hidden="true" className="novu-card-3d-circles">
                      <span />
                      <span />
                    </div>
                    <span className="novu-card-3d-arrow">↗</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Link>
  );
}
