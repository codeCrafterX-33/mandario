"use client";

import { Fragment, useEffect, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { LithoParticleCanvas } from "@/components/litho/LithoParticleCanvas";
import { useFitHeroTitle } from "@/components/litho/useFitHeroTitle";

function MarqueeItems({ items }: { items: { label: string; role: string; href: string; outline: boolean }[] }) {
  return Array.from({ length: 4 }, (_, copy) => <Fragment key={copy}>
    {items.map(item => <span className="litho-member" key={item.label} aria-hidden={copy > 0 ? true : undefined}>
      <span className="litho-who">
        <span className={item.outline ? "litho-text-outline" : undefined}>{item.label}</span>
        <span className="litho-role">{item.role}</span>
        <Link className="litho-in" href={item.href} prefetch={false} tabIndex={copy > 0 ? -1 : undefined}>go</Link>
      </span>
    </span>)}
  </Fragment>);
}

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
    const splits: SplitText[] = [];
    if (!prefersReducedMotion) {
      document.querySelectorAll<HTMLElement>(".words-splitted").forEach((el) => {
        const amount = Number(el.dataset.amount || 1);
        const split = new SplitText(el, { type: "words,chars" });
        splits.push(split);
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
      splits.forEach(split => split.revert());
    };
  }, []);

  return (
    <div className="litho-page" ref={rootRef}>
      <div className="litho-grain-bg" />
      <LithoParticleCanvas chars={["汉", "学", "通"]} rootRef={rootRef} scrollMode="landing" />

      <main id="content">
        {/* Section 1: Hero */}
        <section id="home" className="litho-home-hero">
          <nav className="litho-home-shortcuts" aria-label="Learning shortcuts">
            <Link href="/learn" prefetch={false}>
              Learn Chinese <span aria-hidden="true">→</span>
            </Link>
            <Link href="/learn/hsk/listening" prefetch={false}>
              Listening Lab <span aria-hidden="true">→</span>
            </Link>
          </nav>
          <div className="litho-container">
            <h1 className="litho-title" id="main-title" ref={titleRef}>
              MASTER <span className="litho-text-outline">REAL</span> MANDARIN
            </h1>
            <p className="litho-subtitle" id="main-description">
              We combine <strong>comprehensive Chinese</strong> with official-style{" "}
              <strong>HSK mock exams</strong>, helping learners master tones, vocabulary, and{" "}
              <strong>listening fluency.</strong>
            </p>
            <nav className="litho-hero-actions" aria-label="Exams and vocabulary">
              <Link href="/hsk-exams" prefetch={false}>
                <span>Take a Free HSK Mock</span><span aria-hidden="true"> →</span>
              </Link>
              <Link href="/vocabulary" prefetch={false}>
                <span>Practice Vocabulary</span><span aria-hidden="true"> →</span>
              </Link>
            </nav>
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
              <MarqueeItems items={[{"label": "HSK 1", "role": "150 Core Words", "href": "/hsk-exams", "outline": false}, {"label": "HSK 2", "role": "300 Words", "href": "/hsk-exams", "outline": true}, {"label": "HSK 3", "role": "600 Words", "href": "/hsk-exams", "outline": false}, {"label": "HSK 4", "role": "1,200 Words", "href": "/hsk-exams", "outline": true}]} />
            </h3>

            <h3 className="litho-strip-row litho-strip" data-direction="reverse" data-duration="35">
              <MarqueeItems items={[{"label": "Listening", "role": "Audio Drills", "href": "/quizzes", "outline": false}, {"label": "Vocabulary", "role": "Flashcards", "href": "/vocabulary", "outline": true}, {"label": "Reading", "role": "Passage Practice", "href": "/quizzes", "outline": false}, {"label": "Grammar", "role": "Pattern Review", "href": "/quizzes", "outline": true}]} />
            </h3>

            <h3 className="litho-strip-row litho-strip" data-duration="30">
              <MarqueeItems items={[{"label": "HSK 5", "role": "2,500 Words", "href": "/hsk-exams", "outline": false}, {"label": "HSK 6", "role": "5,000+ Words", "href": "/hsk-exams", "outline": true}, {"label": "Your Dashboard", "role": "Track Progress", "href": "/profile", "outline": false}, {"label": "Free Mock", "role": "Start Today", "href": "/exam/free-hsk-1-mock", "outline": true}]} />
            </h3>
          </div>
        </section>

        <div id="end" />
      </main>
    </div>
  );
}
