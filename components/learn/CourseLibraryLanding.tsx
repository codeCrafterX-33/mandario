"use client";

import Link from "next/link";
import type { StudyAction } from "@/lib/study-next-action";
import { ContinueLearning } from "./ContinueLearning";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Headphones, PenLine } from "lucide-react";
import { LaoshiMascot } from "@/components/mascot/LaoshiMascot";
import type { CourseTrackPreview } from "@/lib/course-preview";
import "./course-library.css";

export function CourseLibraryLanding({ tracks, hsk, nextAction }: {
  tracks: CourseTrackPreview[];
  hsk: { readyLessons: number; totalLessons: number; levelCount: number };
  nextAction: StudyAction;
}) {
  const router = useRouter();
  const [opening, setOpening] = useState<string | null>(null);
  const navigationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (navigationTimer.current) clearTimeout(navigationTimer.current);
  }, []);

  return (
    <main className="lib-stage">
      <div className="lib-wrap">
        <ContinueLearning nextAction={nextAction} />
        <header className="lib-header">
          <p className="lib-eyebrow">MANDARIO STUDY LIBRARY</p>
          <h1>Choose your Mandarin bookshelf</h1>
          <p>
            Pick a structured textbook track below to open its interactive 3D shelf,
            spoken tone labs, stroke practice, and real-world checkpoints.
          </p>
          <Link className="lib-back-link" href="/learn/placement">Find my HSK level →</Link>
        </header>

        <div className="lib-grid">
          {tracks.map((track) => {
            const isHsk = track.id === "hsk-1";
            const { readyLessons, totalLessons } = isHsk ? hsk : track;

            const href = isHsk ? "/learn?track=hsk" : `/learn?track=${track.id}`;
            const displayTitle = isHsk ? "Mandario HSK" : track.title;
            const displayZh = isHsk ? "实用汉语 · HSK 1–6" : track.chineseTitle;
            const displayBadge = isHsk ? "MANDARIO HSK SERIES · NEW" : track.badge;
            const displayPill = `${readyLessons} of ${totalLessons} lessons ready`;
            const displayDesc = isHsk
              ? "Build your Mandarin from HSK 1 to HSK 6 with structured lessons, vocabulary, and listening practice."
              : track.subtitle;
            const ctaLabel = isHsk
              ? "Browse HSK 1–6 levels →"
              : `Open ${track.title} bookshelf →`;

            return (
              <Link
                key={track.id}
                href={href}
                prefetch={false}
                className={`lib-card${opening === track.id ? " lib-card-opening" : ""}`}
                onNavigate={(event) => {
                  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
                  event.preventDefault();
                  if (navigationTimer.current) return;
                  setOpening(track.id);
                  navigationTimer.current = setTimeout(() => router.push(href), 550);
                }}
              >
                <div className="lib-book-stage" aria-hidden="true">
                  <span className="lib-book-floor" />
                  <div
                    className={`lib-book ${
                      isHsk ? "lib-book-hsk" : "lib-book-elementary"
                    }`}
                  >
                    <div className="lib-book-spine" />
                    <div className="lib-book-pages" />
                    <div className="lib-book-inside">
                      <span>学而时习之</span>
                      <strong>{displayTitle}</strong>
                      <span>Your next chapter awaits.</span>
                    </div>
                    <div className="lib-book-cover">
                      <div className="lib-book-top">
                        <span className="lib-book-vol">
                          {isHsk ? "HSK 1–6" : "MANDARIO · VOL 1"}
                        </span>
                        {isHsk && <span className="lib-book-new">NEW</span>}
                      </div>

                      <div className="lib-book-center">
                        <span lang="zh-CN" className="lib-book-zh">
                          {displayZh}
                        </span>
                        <span className="lib-book-en">{displayTitle}</span>
                      </div>

                      <div className="lib-book-foot">
                        <span>{isHsk ? `${hsk.levelCount} LEVELS` : `${track.unitCount} UNITS`}</span>
                        <span>
                          {`${readyLessons} / ${totalLessons} LIVE`}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="lib-meta">
                  <div className="lib-meta-row">
                    <span className="lib-meta-badge">{displayBadge}</span>
                    <span className="lib-meta-pill">{displayPill}</span>
                  </div>
                  <h2>{displayTitle}</h2>
                  <p>{displayDesc}</p>
                  <span className="lib-cta">{ctaLabel}</span>
                </div>
              </Link>
            );
          })}
        </div>

        <Link href="/learn/hsk/listening" prefetch={false} className="lib-listening-banner">
          <span className="lib-listening-icon" aria-hidden="true">
            <Headphones size={22} />
          </span>
          <div className="lib-listening-copy">
            <span className="lib-listening-eyebrow">HSK 1–6</span>
            <strong>HSK Listening Lab</strong>
            <p>
              Practise real-world Mandarin conversations with comprehension checks, line-by-line replays, and Speaking Studio role-play.
            </p>
          </div>
          <span className="lib-listening-cta">Open Listening Lab →</span>
        </Link>

        <Link href="/learn/characters" prefetch={false} className="lib-listening-banner lib-character-banner">
          <span className="lib-listening-icon" aria-hidden="true"><PenLine size={22} /></span>
          <div className="lib-listening-copy">
            <span className="lib-listening-eyebrow">HSK 1 &amp; 2 · HANDWRITING</span>
            <strong>Character Lab</strong>
            <p>Watch the stroke order, trace, and write from memory using characters from your HSK 1 and HSK 2 lessons.</p>
          </div>
          <span className="lib-listening-cta">Open Character Lab →</span>
        </Link>

        <aside className="lib-tip">
          <LaoshiMascot mood="tip" size="xs" />
          <div>
            <strong>Logan Laoshi, your Mandarin teacher:</strong> Pick{" "}
            <strong>Mandario HSK</strong> for real-world HSK 1–6 proficiency
            missions, or <strong>Elementary Comprehensive I</strong> for the
            30-lesson university classroom progression.
          </div>
        </aside>
      </div>
    </main>
  );
}
