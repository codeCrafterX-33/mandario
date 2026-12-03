"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import "./site-footer.css";

const FOOTER_VIDEO_URL =
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260901_122529_931c22c8-8d2d-47c0-ad51-b97f56a91e42.mp4";
const FOOTER_POSTER_URL =
  "https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/4f690bd1-881a-4192-82f2-d714d34c8fb9.png";

type NetworkInformationLike = {
  saveData?: boolean;
  effectiveType?: string;
};

function shouldUseStaticPoster(): boolean {
  if (typeof window === "undefined") return true;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;

  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: NetworkInformationLike;
  };
  if (nav.connection?.saveData) return true;
  if (
    nav.connection?.effectiveType === "slow-2g" ||
    nav.connection?.effectiveType === "2g"
  ) {
    return true;
  }
  if (typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency <= 2) {
    return true;
  }
  if (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 2) {
    return true;
  }
  return false;
}

export function SiteFooter() {
  const footerRef = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [allowVideo, setAllowVideo] = useState(false);
  const [shouldLoadVideo, setShouldLoadVideo] = useState(false);
  const [isInView, setIsInView] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    setAllowVideo(!shouldUseStaticPoster());
  }, []);

  useEffect(() => {
    const node = footerRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setShouldLoadVideo(true);
      setIsInView(true);
      return;
    }

    const loadObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoadVideo(true);
          loadObserver.disconnect();
        }
      },
      { rootMargin: "250px 0px" },
    );
    loadObserver.observe(node);

    const visibilityObserver = new IntersectionObserver(
      (entries) => {
        setIsInView(entries.some((entry) => entry.isIntersecting));
      },
      { threshold: 0.01 },
    );
    visibilityObserver.observe(node);

    return () => {
      loadObserver.disconnect();
      visibilityObserver.disconnect();
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !allowVideo || !shouldLoadVideo || videoFailed) return;

    const syncPlayback = () => {
      if (isInView && document.visibilityState === "visible") {
        void video.play().catch(() => {
          // Autoplay blocked or low-power mode — poster remains visible cleanly.
        });
      } else {
        video.pause();
      }
    };

    syncPlayback();
    document.addEventListener("visibilitychange", syncPlayback);
    return () => {
      document.removeEventListener("visibilitychange", syncPlayback);
      video.pause();
    };
  }, [allowVideo, shouldLoadVideo, isInView, videoFailed]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail("");
  };

  const renderVideo = allowVideo && shouldLoadVideo && !videoFailed;

  return (
    <footer className="mandario-footer" ref={footerRef}>
      <div className="mf-media" aria-hidden="true">
        {renderVideo ? (
          <video
            ref={videoRef}
            className="mf-bg"
            muted
            loop
            playsInline
            preload="metadata"
            disablePictureInPicture
            disableRemotePlayback
            poster={FOOTER_POSTER_URL}
            onError={() => setVideoFailed(true)}
          >
            <source src={FOOTER_VIDEO_URL} type="video/mp4" />
          </video>
        ) : (
          <img
            className="mf-bg mf-bg-still"
            src={FOOTER_POSTER_URL}
            alt=""
            loading="lazy"
            decoding="async"
          />
        )}
      </div>

      <div className="mf-inner">
        <div className="mf-grid">
          <div className="mf-brand">
            <Link href="/" className="mf-brand-lockup" prefetch={false}>
              <svg
                className="mf-brand-mark"
                viewBox="0 0 96 120"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <ellipse cx="48" cy="60" rx="45" ry="57" />
                <path d="M48 88V46" strokeLinecap="round" />
                <path d="M48 58c-8-2-14-8-16-16 9 0 15 5 16 16Zm0 0c8-2 14-8 16-16-9 0-15 5-16 16Z" />
                <path d="M48 74c-9-2-15-8-17-17 10 0 16 6 17 17Zm0 0c9-2 15-8 17-17-10 0-16 6-17 17Z" />
                <path d="M48 46c-6-3-9-9-8-16 6 3 9 9 8 16Zm0 0c6-3 9-9 8-16-6 3-9 9-8 16Z" />
                <path d="M30 44c-5 1-9-1-12-5 5-2 9-1 12 5Zm36 0c5 1 9-1 12-5-5-2-9-1-12 5Z" />
              </svg>
              <span className="mf-brand-name">Mandario</span>
            </Link>

            <p className="mf-brand-blurb">
              Comprehensive Mandarin Chinese lessons, timed HSK 1–6 mock exams, and daily listening &amp; character craft.
            </p>

            <ul className="mf-contact-list">
              <li>
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm0 4-8 5-8-5V6l8 5 8-5v2Z" />
                </svg>
                <a href="mailto:hello@mandario.app">hello@mandario.app</a>
              </li>
              <li>
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 3 1 9l11 6 9-4.91V17h2V9L12 3Zm-7 9.18V16l7 3.82L19 16v-3.82l-7 3.82-7-3.82Z" />
                </svg>
                <span>HSK 1–6 &amp; Elementary Course</span>
              </li>
              <li>
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5Z" />
                </svg>
                <span>Mandarin · Worldwide</span>
              </li>
            </ul>
          </div>

          <nav className="mf-col" aria-label="Learn">
            <h2 className="mf-col-title">Learn</h2>
            <ul className="mf-link-list">
              <li>
                <Link href="/learn" prefetch={false}>
                  Elementary Course
                </Link>
              </li>
              <li>
                <Link href="/learn/your-first-hello" prefetch={false}>
                  Lesson 1: Hello
                </Link>
              </li>
              <li>
                <Link href="/learn/at-the-fruit-market" prefetch={false}>
                  Unit 2: City Life
                </Link>
              </li>
              <li>
                <Link href="/vocabulary" prefetch={false}>
                  Vocabulary Studio
                </Link>
              </li>
              <li>
                <Link href="/quizzes" prefetch={false}>
                  Practice Quizzes
                </Link>
              </li>
            </ul>
          </nav>

          <nav className="mf-col" aria-label="HSK Exams">
            <h2 className="mf-col-title">HSK Exams</h2>
            <ul className="mf-link-list">
              <li>
                <Link href="/hsk-exams" prefetch={false}>
                  All HSK Levels
                </Link>
              </li>
              <li>
                <Link href="/hsk-exams/hsk-1" prefetch={false}>
                  HSK 1 Papers
                </Link>
              </li>
              <li>
                <Link href="/hsk-exams/hsk-2" prefetch={false}>
                  HSK 2 Papers
                </Link>
              </li>
              <li>
                <Link href="/hsk-exams/hsk-3" prefetch={false}>
                  HSK 3 Papers
                </Link>
              </li>
              <li>
                <Link href="/hsk-exams/hsk-4" prefetch={false}>
                  HSK 4 Papers
                </Link>
              </li>
            </ul>
          </nav>

          <nav className="mf-col" aria-label="Account and access">
            <h2 className="mf-col-title">Study Desk</h2>
            <ul className="mf-link-list">
              <li>
                <Link href="/membership" prefetch={false}>
                  Membership Plans
                </Link>
              </li>
              <li>
                <Link href="/profile" prefetch={false}>
                  Your Dashboard
                </Link>
              </li>
              <li>
                <Link href="/profile/progress" prefetch={false}>
                  Study Progress
                </Link>
              </li>
              <li>
                <Link href="/profile/review" prefetch={false}>
                  Review Queue
                </Link>
              </li>
            </ul>
          </nav>

          <div className="mf-newsletter">
            <h2 className="mf-col-title">The Letter</h2>
            <p>
              Sign up for early notice on new Elementary units, HSK mock papers, &amp; members-only study guides.
            </p>
            <form className="mf-subscribe" onSubmit={handleSubmit}>
              <label htmlFor="mf-nl-email" className="mf-sr-only">
                Email address
              </label>
              <input
                id="mf-nl-email"
                type="email"
                name="email"
                placeholder="Leave your email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (subscribed) setSubscribed(false);
                }}
              />
              <button type="submit" aria-label="Subscribe">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 12h15M13 6l6 6-6 6" />
                </svg>
              </button>
            </form>
            {subscribed && (
              <p className="mf-status" role="status">
                ✦ Thanks! You&rsquo;re on the Mandario study dispatch list.
              </p>
            )}
          </div>
        </div>

        <div className="mf-bottom">
          <div className="mf-socials">
            <a href="#" aria-label="Facebook">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M13.5 21v-8.2h2.75l.42-3.2H13.5V7.55c0-.93.26-1.56 1.59-1.56h1.7V3.13A22.7 22.7 0 0 0 14.32 3c-2.45 0-4.12 1.5-4.12 4.24v2.36H7.44v3.2h2.76V21h3.3Z" />
              </svg>
            </a>
            <a href="#" aria-label="Twitter">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M18.24 2.25h3.31l-7.23 8.26L22.82 21.75h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z" />
              </svg>
            </a>
            <a href="#" aria-label="Instagram">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M7.8 2h8.4A5.8 5.8 0 0 1 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8A5.8 5.8 0 0 1 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2Zm-.2 2A3.6 3.6 0 0 0 4 7.6v8.8A3.6 3.6 0 0 0 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6A3.6 3.6 0 0 0 16.4 4H7.6Zm9.65 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />
              </svg>
            </a>
            <a href="#" aria-label="LinkedIn">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M6.94 5a2 2 0 1 1-4-.002 2 2 0 0 1 4 .002ZM7 8.48H3V21h4V8.48Zm6.32 0H9.34V21h3.94v-6.57c0-3.66 4.77-4 4.77 0V21H22v-7.93c0-6.17-7.06-5.94-8.72-2.91l.04-1.68Z" />
              </svg>
            </a>
          </div>

          <nav className="mf-legal" aria-label="Legal and pathway links">
            <span>© 2026 Mandario</span>
            <Link href="/learn" prefetch={false}>
              Curriculum
            </Link>
            <Link href="/hsk-exams" prefetch={false}>
              HSK Pathway
            </Link>
            <Link href="/membership" prefetch={false}>
              Membership
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
