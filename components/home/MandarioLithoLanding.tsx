"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { LithoParticleCanvas } from "@/components/litho/LithoParticleCanvas";
import { useFitHeroTitle } from "@/components/litho/useFitHeroTitle";

export function MandarioLithoLanding() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement | null>(null);

  useFitHeroTitle(titleRef);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger, SplitText);

    const isMobile = window.innerWidth <= 768;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Marquees
    const strips = Array.from(document.querySelectorAll<HTMLElement>(".litho-strip"));
    const marqueeTweens: gsap.core.Tween[] = [];
    const stripCleanups: Array<() => void> = [];

    strips.forEach((strip) => {
      if (!strip.dataset.duplicated) {
        const original = strip.innerHTML;
        strip.innerHTML = original + original + original + original;
        strip.dataset.duplicated = "true";
      }
      const duration = Number(strip.dataset.duration || 30);
      const reverse = strip.dataset.direction === "reverse";
      const tween = gsap.to(strip, {
        keyframes: { xPercent: reverse ? [-25, 0] : [0, -25] },
        duration,
        repeat: -1,
        ease: "none",
        paused: prefersReducedMotion,
      });
      marqueeTweens.push(tween);

      const onEnter = () => {
        gsap.to(tween, { timeScale: 0.15, duration: 0.5, ease: "power3.out" });
      };
      const onLeave = () => {
        gsap.to(tween, { timeScale: 1, duration: 0.5, ease: "power3.out" });
      };
      strip.addEventListener("mouseenter", onEnter);
      strip.addEventListener("mouseleave", onLeave);
      stripCleanups.push(() => {
        strip.removeEventListener("mouseenter", onEnter);
        strip.removeEventListener("mouseleave", onLeave);
      });
    });

    const hashCleanups: Array<() => void> = [];
    document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((anchor) => {
      const onClick = (ev: MouseEvent) => {
        const hash = anchor.getAttribute("href");
        if (!hash || hash === "#") return;
        ev.preventDefault();
        document.querySelector(hash)?.scrollIntoView({ behavior: "smooth" });
      };
      anchor.addEventListener("click", onClick);
      hashCleanups.push(() => anchor.removeEventListener("click", onClick));
    });

    const splitTweens: gsap.core.Tween[] = [];
    if (!prefersReducedMotion) {
      document.querySelectorAll<HTMLElement>(".words-splitted").forEach((el) => {
        const amount = Number(el.dataset.amount || 1);
        const split = new SplitText(el, { type: "words,chars" });
        gsap.set(split.words, { overflow: "hidden" });
        gsap.set(split.chars, { display: "inline-block", autoAlpha: 0, y: 80 });
        const tween = gsap.to(split.chars, {
          y: 0,
          autoAlpha: 1,
          ease: "power3.out",
          stagger: { amount: amount / 2.5 },
          scrollTrigger: {
            trigger: el,
            start: isMobile ? "top 65%" : "top 90%",
            once: true,
          },
        });
        splitTweens.push(tween);
      });
    }

    return () => {
      stripCleanups.forEach((fn) => fn());
      hashCleanups.forEach((fn) => fn());
      marqueeTweens.forEach((t) => t.kill());
      splitTweens.forEach((t) => {
        t.scrollTrigger?.kill();
        t.kill();
      });
    };
  }, []);

  return (
    <div className="litho-page" ref={rootRef}>
      <div className="litho-grain-bg" />
      <LithoParticleCanvas chars={["汉", "学", "通"]} rootRef={rootRef} scrollMode="landing" />

      <main id="content">
        {/* Section 1: Hero */}
        <section id="home">
          <div className="litho-container">
            <h1 className="litho-title" id="main-title" ref={titleRef}>
              MASTER <span className="litho-text-outline">REAL</span> MANDARIN
            </h1>
            <p className="litho-subtitle" id="main-description">
              We combine <strong>comprehensive Chinese</strong> with official-style{" "}
              <strong>HSK mock exams</strong>, helping learners master tones, vocabulary, and{" "}
              <strong>listening fluency.</strong>
            </p>
            <div className="litho-hero-actions">
              <Link href="/hsk-exams" prefetch={false}>Take a Free HSK Mock →</Link>
              <Link href="/vocabulary" prefetch={false}>Practice Vocabulary →</Link>
            </div>
          </div>
        </section>

        {/* Section 2: Curriculum */}
        <section id="craft">
          <div className="litho-ov">
            <h3 className="litho-marquee litho-strip" data-duration="30">
              <span className="litho-text-outline">HSK Mastery</span>
              <span>HSK Mastery</span>
            </h3>
          </div>

          <div className="litho-container">
            <div className="litho-cols">
              <div className="words-splitted" data-amount="1">
                <h3>HSK Exams</h3>
                <ul>
                  <li>
                    <div>HSK 1–6 Timed Mocks</div>
                  </li>
                  <li>
                    <div>Real Exam Simulation</div>
                  </li>
                  <li>
                    <div>Section Accuracy Breakdown</div>
                  </li>
                </ul>
              </div>

              <div className="words-splitted" data-amount="1">
                <h3>Listening</h3>
                <ul>
                  <li>
                    <div>Native Mandarin Audio</div>
                  </li>
                  <li>
                    <div>0.8x &amp; 1.0x Speed Lab</div>
                  </li>
                  <li>
                    <div>Dialogue Comprehension</div>
                  </li>
                </ul>
              </div>

              <div className="words-splitted" data-amount="1">
                <h3>Vocabulary</h3>
                <ul>
                  <li>
                    <div>Interactive Flashcards</div>
                  </li>
                  <li>
                    <div>Pinyin &amp; Hanzi Toggles</div>
                  </li>
                  <li>
                    <div>Quick Recall Quizzes</div>
                  </li>
                </ul>
              </div>

              <div className="words-splitted" data-amount="1">
                <h3>Grammar</h3>
                <ul>
                  <li>
                    <div>Sentence Structure Drills</div>
                  </li>
                  <li>
                    <div>Measure Word Mastery</div>
                  </li>
                  <li>
                    <div>Detailed Explanations</div>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: HSK Pathway */}
        <section id="guild">
          <div className="litho-container">
            <div className="litho-guild-copy words-splitted" data-amount="3">
              <h2 className="litho-title">
                OUR
                <br />
                <span className="litho-text-outline">CHINESE</span>
                <br />
                PATHWAY
              </h2>
              <p className="litho-subtitle">
                A structured journey from <strong>HSK 1 foundations</strong> to{" "}
                <strong>HSK 6 fluency</strong>, uniting listening drills, character recall, and{" "}
                <strong>real mock testing</strong> in one focused studio.
              </p>
            </div>
          </div>

          <div className="litho-ov">
            <h3 className="litho-strip-row litho-strip first" data-duration="32">
              <span className="litho-member">
                <span className="litho-who">
                  <span>HSK 1</span>
                  <span className="litho-role">150 Core Words</span>
                  <Link className="litho-in" href="/hsk-exams" prefetch={false}>
                    go
                  </Link>
                </span>
              </span>
              <span className="litho-member">
                <span className="litho-who">
                  <span className="litho-text-outline">HSK 2</span>
                  <span className="litho-role">300 Words</span>
                  <Link className="litho-in" href="/hsk-exams" prefetch={false}>
                    go
                  </Link>
                </span>
              </span>
              <span className="litho-member">
                <span className="litho-who">
                  <span>HSK 3</span>
                  <span className="litho-role">600 Words</span>
                  <Link className="litho-in" href="/hsk-exams" prefetch={false}>
                    go
                  </Link>
                </span>
              </span>
              <span className="litho-member">
                <span className="litho-who">
                  <span className="litho-text-outline">HSK 4</span>
                  <span className="litho-role">1,200 Words</span>
                  <Link className="litho-in" href="/hsk-exams" prefetch={false}>
                    go
                  </Link>
                </span>
              </span>
            </h3>

            <h3 className="litho-strip-row litho-strip" data-direction="reverse" data-duration="35">
              <span className="litho-member">
                <span className="litho-who">
                  <span>Listening</span>
                  <span className="litho-role">Audio Drills</span>
                  <Link className="litho-in" href="/quizzes" prefetch={false}>
                    go
                  </Link>
                </span>
              </span>
              <span className="litho-member">
                <span className="litho-who">
                  <span className="litho-text-outline">Vocabulary</span>
                  <span className="litho-role">Flashcards</span>
                  <Link className="litho-in" href="/vocabulary" prefetch={false}>
                    go
                  </Link>
                </span>
              </span>
              <span className="litho-member">
                <span className="litho-who">
                  <span>Reading</span>
                  <span className="litho-role">Passage Practice</span>
                  <Link className="litho-in" href="/quizzes" prefetch={false}>
                    go
                  </Link>
                </span>
              </span>
              <span className="litho-member">
                <span className="litho-who">
                  <span className="litho-text-outline">Grammar</span>
                  <span className="litho-role">Pattern Review</span>
                  <Link className="litho-in" href="/quizzes" prefetch={false}>
                    go
                  </Link>
                </span>
              </span>
            </h3>

            <h3 className="litho-strip-row litho-strip" data-duration="30">
              <span className="litho-member">
                <span className="litho-who">
                  <span>HSK 5</span>
                  <span className="litho-role">2,500 Words</span>
                  <Link className="litho-in" href="/hsk-exams" prefetch={false}>
                    go
                  </Link>
                </span>
              </span>
              <span className="litho-member">
                <span className="litho-who">
                  <span className="litho-text-outline">HSK 6</span>
                  <span className="litho-role">5,000+ Words</span>
                  <Link className="litho-in" href="/hsk-exams" prefetch={false}>
                    go
                  </Link>
                </span>
              </span>
              <span className="litho-member">
                <span className="litho-who">
                  <span>Your Dashboard</span>
                  <span className="litho-role">Track Progress</span>
                  <Link className="litho-in" href="/profile" prefetch={false}>
                    go
                  </Link>
                </span>
              </span>
              <span className="litho-member">
                <span className="litho-who">
                  <span className="litho-text-outline">Free Mock</span>
                  <span className="litho-role">Start Today</span>
                  <Link className="litho-in" href="/exam/free-hsk-1-mock" prefetch={false}>
                    go
                  </Link>
                </span>
              </span>
            </h3>
          </div>
        </section>

        <div id="end" />
      </main>
    </div>
  );
}
