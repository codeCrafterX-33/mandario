"use client";

import Link from "next/link";
import type { CourseResume } from "@/lib/course-resume";
import { ContinueLearning } from "./ContinueLearning";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Headphones } from "lucide-react";
import { LaoshiMascot } from "@/components/mascot/LaoshiMascot";
import { CourseTrack } from "@/lib/chinese-course";
import "./course-library.css";

export function CourseLibraryLanding({ tracks, resume = null }: { tracks: CourseTrack[]; resume?: CourseResume | null }) {
  const router = useRouter();
  const [opening, setOpening] = useState<string | null>(null);
  const navigationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (navigationTimer.current) clearTimeout(navigationTimer.current);
  }, []);

  return (
    <main className="lib-stage">
      <div className="lib-wrap">
        <ContinueLearning resume={resume} />
        <header className="lib-header">
          <p className="lib-eyebrow">MANDARIO STUDY LIBRARY</p>
          <h1>Choose your Mandarin bookshelf</h1>
          <p>
            Pick a structured textbook track below to open its interactive 3D shelf,
            spoken tone labs, stroke practice, and real-world checkpoints.
          </p>
        </header>

        <div className="lib-grid">
          {tracks.map((track) => {
            const isHsk = track.id === "hsk-1";
            const totalLessons = track.units.reduce(
              (sum, unit) => sum + unit.lessons.length,
              0,
            );
            const readyLessons = track.lessons.length;

            const href = isHsk ? "/learn?track=hsk" : `/learn?track=${track.id}`;
            const displayTitle = isHsk ? "Mandario HSK" : track.title;
            const displayZh = isHsk ? "实用汉语 · HSK 1–6" : track.chineseTitle;
            const displayBadge = isHsk ? "MANDARIO HSK SERIES · NEW" : track.badge;
            const displayPill = isHsk
              ? "HSK 1–4 complete"
              : `${readyLessons} of ${totalLessons} lessons ready`;
            const displayDesc = isHsk
              ? "Six-level HSK 1–6 proficiency pathway. Study HSK 1–3 with 12 lessons per level, then explore all 20 lessons in HSK 4."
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
                        <span>{isHsk ? "6 LEVELS" : `${track.units.length} UNITS`}</span>
                        <span>
                          {isHsk ? "HSK 1–4" : `${readyLessons} / ${totalLessons} LIVE`}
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
            <span className="lib-listening-eyebrow">HSK 1–4</span>
            <strong>HSK Listening Lab</strong>
            <p>
              Practise real-world Mandarin conversations with comprehension checks, line-by-line replays, and Speaking Studio role-play.
            </p>
          </div>
          <span className="lib-listening-cta">Open Listening Lab →</span>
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
