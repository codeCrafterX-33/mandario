"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { HskDepthExplorer } from "./HskDepthExplorer";
import { HskExamDeckCard } from "./HskExamDeckCard";
import { HskLevelCard3D, type HskLevelCardData } from "./HskLevelCard3D";
import "./hsk-novu.css";

export type HskExamSummary = {
  progress?: import("@/lib/exam-card-progress").ExamCardProgress;
  id: string;
  title: string;
  slug: string;
  price: number;
  duration: number;
  questionCount: number;
  hskLevel: number | null;
  subjects: string[];
};

export type HskCategorySummary = {
  id: string;
  name: string;
  slug: string;
  description: string;
  exams: HskExamSummary[];
};

type HskNovuExperienceProps = {
  mode: "index" | "category";
  categories: HskCategorySummary[];
  allCategories: Array<{ id: string; name: string; slug: string; examCount: number }>;
  activeCategorySlug?: string;
};

type HskLevelCard = {
  name: string;
  code: string;
  tag: string;
  href: string;
  imageUrl: string;
};

type CachedFrame = {
  blob: Blob;
  leftColor: string;
  rightColor: string;
};

type LenisInstance = {
  raf: (time: number) => void;
  scrollTo: (target: number | string | HTMLElement, options?: { duration?: number }) => void;
  destroy: () => void;
};

type Mp4BoxSample = {
  data: Uint8Array;
  cts: number;
  duration: number;
  timescale: number;
  is_sync: boolean;
};

type Mp4BoxFile = {
  onReady: (info: {
    videoTracks: Array<{
      id: number;
      codec: string;
      nb_samples: number;
      video: { width: number; height: number };
    }>;
  }) => void;
  onSamples: (id: number, user: unknown, samples: Mp4BoxSample[]) => void;
  appendBuffer: (buffer: ArrayBuffer & { fileStart: number }) => number;
  setExtractionOptions: (id: number, user: unknown, opts: { nbSamples: number }) => void;
  start: () => void;
  flush: () => void;
  getTrackById: (id: number) => {
    mdia?: {
      minf?: {
        stbl?: {
          stsd?: {
            entries?: Array<{
              avcC?: {
                write: (stream: unknown) => void;
              };
            }>;
          };
        };
      };
    };
  };
};

declare global {
  interface Window {
    MP4Box?: {
      createFile: () => Mp4BoxFile;
    };
    DataStream?: {
      new (buffer?: ArrayBuffer, byteOffset?: number, endianness?: boolean): {
        buffer: ArrayBuffer;
      };
      BIG_ENDIAN: boolean;
    };
    Lenis?: new (opts: {
      lerp: number;
      smoothWheel: boolean;
      wheelMultiplier: number;
      anchors: boolean;
    }) => LenisInstance;
  }
}

const CUSTOM_VIDEO_URL =
  process.env.NEXT_PUBLIC_MANDARIO_HSK_VIDEO_URL || "/videos/mandario-hsk-orbit.mp4?v=3";
const HERO_STILL_URL = "/images/mandario/hsk-hero.png";
const STORY_STILL_URL = "/images/mandario/hsk-story.png";
const MP4BOX_CDN = "https://cdn.jsdelivr.net/npm/mp4box@0.5.2/dist/mp4box.all.min.js";
const LENIS_CDN = "https://cdn.jsdelivr.net/npm/lenis@1.1.13/dist/lenis.min.js";

const TOTAL_FRAMES = 241;
const MAX_FRAME_INDEX = TOTAL_FRAMES - 1;

const HSK_SHOWCASE_BASE: HskLevelCardData[] = [
  {
    level: 1,
    name: "HSK 1",
    hanzi: "一级",
    tier: "FOUNDATION",
    code: "01",
    words: "150 WORDS",
    cefr: "CEFR A1",
    href: "/exam/free-hsk-1-mock",
  },
  {
    level: 2,
    name: "HSK 2",
    hanzi: "二级",
    tier: "ELEMENTARY",
    code: "02",
    words: "300 WORDS",
    cefr: "CEFR A2",
    href: "/hsk-exams/hsk-1-2",
  },
  {
    level: 3,
    name: "HSK 3",
    hanzi: "三级",
    tier: "INTERMEDIATE",
    code: "03",
    words: "600 WORDS",
    cefr: "CEFR B1",
    href: "/hsk-exams/hsk-3-4",
  },
  {
    level: 4,
    name: "HSK 4",
    hanzi: "四级",
    tier: "UPPER-INT",
    code: "04",
    words: "1,200 WORDS",
    cefr: "CEFR B2",
    href: "/hsk-exams/hsk-3-4",
  },
  {
    level: 5,
    name: "HSK 5",
    hanzi: "五级",
    tier: "ADVANCED",
    code: "05",
    words: "2,500 WORDS",
    cefr: "CEFR C1",
    href: "/hsk-exams",
  },
  {
    level: 6,
    name: "HSK 6",
    hanzi: "六级",
    tier: "MASTERY",
    code: "06",
    words: "5,000+ WORDS",
    cefr: "CEFR C2",
    href: "/hsk-exams",
  },
];

const HSK_SHOWCASE_CARDS = [...HSK_SHOWCASE_BASE, ...HSK_SHOWCASE_BASE];

function clamp(v: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function loadScriptOnce(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === "true") {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), {
        once: true,
      });
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.addEventListener(
      "load",
      () => {
        script.dataset.loaded = "true";
        resolve();
      },
      { once: true },
    );
    script.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), {
      once: true,
    });
    document.head.appendChild(script);
  });
}

function createFrameEncoderWorkerScript(): string {
  return `
    let canvas = null;
    let ctx = null;
    function avgEdgeColor(data, height, width, startX) {
      let r = 0, g = 0, b = 0, count = 0;
      for (let y = 0; y < height; y += 2) {
        for (let dx = 0; dx < 4; dx += 1) {
          const x = Math.min(width - 1, Math.max(0, startX + dx));
          const idx = (y * width + x) * 4;
          r += data[idx];
          g += data[idx + 1];
          b += data[idx + 2];
          count += 1;
        }
      }
      if (!count) return "rgb(233,230,225)";
      return "rgb(" + Math.round(r / count) + "," + Math.round(g / count) + "," + Math.round(b / count) + ")";
    }
    self.onmessage = async (e) => {
      const { index, time, frame } = e.data;
      try {
        const w = frame.displayWidth || frame.codedWidth || 1280;
        const h = frame.displayHeight || frame.codedHeight || 720;
        if (!canvas || canvas.width !== w || canvas.height !== h) {
          canvas = new OffscreenCanvas(w, h);
          ctx = canvas.getContext("2d", { willReadFrequently: true });
        }
        ctx.drawImage(frame, 0, 0, w, h);
        frame.close();
        const imgData = ctx.getImageData(0, 0, w, h).data;
        const leftColor = avgEdgeColor(imgData, h, w, 0);
        const rightColor = avgEdgeColor(imgData, h, w, w - 4);
        const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.95 });
        self.postMessage({ index, time, blob, leftColor, rightColor });
      } catch (err) {
        try { frame.close(); } catch {}
        self.postMessage({ index, error: true });
      }
    };
  `;
}

function renderChars(text: string) {
  return Array.from(text).map((ch, idx) => (
    <span className="novu-wm-ch" key={`${ch}-${idx}`}>
      {ch === " " ? "\u00A0" : ch}
    </span>
  ));
}

export function HskNovuExperience({
  mode,
  categories,
  allCategories,
  activeCategorySlug,
}: HskNovuExperienceProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const heroStillRef = useRef<HTMLImageElement | null>(null);
  const storyStillRef = useRef<HTMLImageElement | null>(null);
  const storyStillBgRef = useRef<HTMLImageElement | null>(null);
  const wordmarkRef = useRef<HTMLHeadingElement | null>(null);
  const wmPart1Ref = useRef<HTMLSpanElement | null>(null);
  const wmPart2Ref = useRef<HTMLSpanElement | null>(null);
  const panel1Ref = useRef<HTMLElement | null>(null);
  const panel2Ref = useRef<HTMLElement | null>(null);
  const dashesRef = useRef<HTMLDivElement | null>(null);
  const dash1FillRef = useRef<HTMLSpanElement | null>(null);
  const dash2FillRef = useRef<HTMLSpanElement | null>(null);
  const partnersRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const trackFillRef = useRef<HTMLDivElement | null>(null);
  const exambarBtnRef = useRef<HTMLButtonElement | null>(null);
  const lenisRef = useRef<LenisInstance | null>(null);
  const stopIndexRef = useRef(0);
  const wasDraggedRef = useRef(false);

  const [selectedLevel, setSelectedLevel] = useState(() => Math.max(0, (categories.flatMap(category => category.exams).find(exam => exam.hskLevel)?.hskLevel ?? 1) - 1));
  const levelExams = categories.flatMap(category => category.exams).filter(exam => exam.hskLevel === selectedLevel + 1);
  const activeCategory = mode === "category" ? categories[0] : undefined;
  const firstFreeExam = categories
    .flatMap((category) => category.exams)
    .find((exam) => exam.price === 0);
  const firstExam = categories.flatMap((category) => category.exams)[0];
  const primaryExamHref = `/exam/${(firstFreeExam ?? firstExam)?.slug ?? "free-hsk-1-mock"}`;

  const wmLeftText = "HSK";
  const wmRightText = "EXAMS";

  const scrollToTarget = (target: number | string | HTMLElement) => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { duration: 1.6 });
      return;
    }
    if (typeof target === "number") {
      window.scrollTo({ top: target, behavior: "smooth" });
      return;
    }
    const el = typeof target === "string" ? document.querySelector(target) : target;
    el?.scrollIntoView({ behavior: "smooth" });
  };

  const triggerExambarJump = () => {
    const btn = exambarBtnRef.current;
    if (btn) {
      btn.classList.add("hit");
      window.setTimeout(() => btn.classList.remove("hit"), 140);
    }

    const walkEl = document.getElementById("walk");
    const partnersEl = partnersRef.current;
    const vh = window.innerHeight;
    const walkTop = walkEl ? walkEl.getBoundingClientRect().top + window.scrollY : vh;

    const stops: Array<number | HTMLElement> = [
      0,
      walkTop + vh * 0.02,
      walkTop + vh * 1.35,
      partnersEl ?? walkTop + vh * 2.5,
    ];

    stopIndexRef.current = (stopIndexRef.current + 1) % stops.length;
    scrollToTarget(stops[stopIndexRef.current]);
  };

  const handleRandomShowcase = () => {
    const track = trackRef.current;
    scrollToTarget("#partners");
    const levels = document.querySelectorAll<HTMLButtonElement>(".hsk-depth-tabs button");
    if (levels.length) {
      levels[Math.floor(Math.random() * levels.length)].click();
      return;
    }
    if (track) {
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      const randomX = Math.random() * maxScroll * 0.7;
      track.scrollTo({ left: randomX, behavior: "smooth" });
    }
  };

  useEffect(() => {
    let destroyed = false;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isPhone = () => window.innerWidth <= 820;

    document.body.classList.add("novu-active");
    if (!prefersReducedMotion) {
      document.body.classList.add("pre");
    }

    const updateVw = () => {
      document.documentElement.style.setProperty("--vw", `${document.documentElement.clientWidth}px`);
    };
    updateVw();

    // Wordmark letter-spacing fitter (desktop only: spans 53u -> 1387u)
    const fitWordmark = () => {
      const p1 = wmPart1Ref.current;
      const p2 = wmPart2Ref.current;
      if (!p1 || !p2) return;
      if (isPhone()) {
        p1.style.letterSpacing = "";
        p2.style.letterSpacing = "";
        return;
      }

      const u = document.documentElement.clientWidth / 1440;
      const fitPart = (el: HTMLSpanElement, targetUnits: number) => {
        el.style.letterSpacing = "0px";
        const natural = el.getBoundingClientRect().width;
        const letters = Math.max(2, el.textContent?.trim().length ?? 2);
        const spacing = (targetUnits * u - natural) / (letters - 1);
        el.style.letterSpacing = `${spacing.toFixed(2)}px`;
      };

      fitPart(p1, 440);
      fitPart(p2, 752);
    };

    fitWordmark();
    void document.fonts.ready.then(() => {
      if (!destroyed) fitWordmark();
    });

    // Opening timeline (Web Animations)
    let revealDone = false;
    const revealAll = () => {
      if (revealDone) return;
      revealDone = true;
      document.body.classList.remove("pre");
    };

    let clearOpeningTimers = () => {};
    if (!prefersReducedMotion) {
      const runOpening = () => {
        if (destroyed || revealDone) return;
        revealAll();

        const ease = "cubic-bezier(0.16, 1, 0.3, 1)";
        const anims: Animation[] = [];

        const still = heroStillRef.current;
        if (still && (isPhone() || prefersReducedMotion)) {
          anims.push(
            still.animate(
              [
                { opacity: 0, transform: "scale(1.08)", filter: "blur(10px)" },
                { opacity: 1, transform: "scale(1)", filter: "blur(0px)" },
              ],
              { duration: 1800, delay: 0, easing: ease, fill: "backwards" },
            ),
          );
        }

        document.querySelectorAll<HTMLElement>(".novu-wm-ch").forEach((ch, i) => {
          anims.push(
            ch.animate(
              [
                { opacity: 0, transform: "translateY(60%) rotate(4deg)" },
                { opacity: 1, transform: "translateY(0) rotate(0deg)" },
              ],
              { duration: 1100, delay: 250 + i * 55, easing: ease, fill: "backwards" },
            ),
          );
        });

        document.querySelectorAll<HTMLElement>(".novu-copy .novu-line > span").forEach((line, i) => {
          anims.push(
            line.animate(
              [
                { opacity: 0, transform: "translateY(100%)" },
                { opacity: 1, transform: "translateY(0)" },
              ],
              { duration: 900, delay: 850 + i * 70, easing: ease, fill: "backwards" },
            ),
          );
        });

        const tag = document.querySelector<HTMLElement>(".novu-tag");
        if (tag) {
          anims.push(
            tag.animate(
              [
                { opacity: 0, transform: "translateX(-20px)" },
                { opacity: 1, transform: "translateX(0)" },
              ],
              { duration: 900, delay: 1300, easing: ease, fill: "backwards" },
            ),
          );
        }

        document
          .querySelectorAll<HTMLElement>(".novu-nav-left, .novu-nav-center, .novu-nav-right")
          .forEach((el, i) => {
            anims.push(
              el.animate(
                [
                  { opacity: 0, transform: "translateY(-24px)" },
                  { opacity: 1, transform: "translateY(0)" },
                ],
                { duration: 900, delay: 500 + i * 80, easing: ease, fill: "backwards" },
              ),
            );
          });

        document.querySelectorAll<HTMLElement>(".novu-bar > *").forEach((el, i) => {
          const isSwitch = el.classList.contains("novu-switch");
          const fromT = isSwitch ? "translateX(-50%) translateY(24px)" : "translateY(24px)";
          const toT = isSwitch ? "translateX(-50%) translateY(0)" : "translateY(0)";
          anims.push(
            el.animate(
              [
                { opacity: 0, transform: fromT },
                { opacity: 1, transform: toT },
              ],
              { duration: 900, delay: 700 + i * 80, easing: ease, fill: "backwards" },
            ),
          );
        });

        Promise.allSettled(anims.map((a) => a.finished)).then(() => {
          anims.forEach((a) => a.cancel());
        });
      };

      void document.fonts.ready.then(runOpening);
      const t4 = window.setTimeout(runOpening, 4000);
      const t6 = window.setTimeout(revealAll, 6000);
      clearOpeningTimers = () => {
        window.clearTimeout(t4);
        window.clearTimeout(t6);
      };
    }

    // Load Mandario stills on phones or reduced motion
    const loadStillsIfNeeded = () => {
      if (!isPhone() && !prefersReducedMotion) return;
      if (heroStillRef.current && !heroStillRef.current.src) {
        heroStillRef.current.src = HERO_STILL_URL;
      }
      if (storyStillRef.current && !storyStillRef.current.src) {
        storyStillRef.current.src = STORY_STILL_URL;
      }
      if (storyStillBgRef.current && !storyStillBgRef.current.src) {
        storyStillBgRef.current.src = STORY_STILL_URL;
      }
    };
    loadStillsIfNeeded();

    // Smooth scrolling (Lenis) when motion is allowed
    if (!prefersReducedMotion) {
      void loadScriptOnce(LENIS_CDN)
        .then(() => {
          if (destroyed || !window.Lenis) return;
          lenisRef.current = new window.Lenis({
            lerp: 0.085,
            smoothWheel: true,
            wheelMultiplier: 1,
            anchors: true,
          });
        })
        .catch(() => {});
    }

    // Scene cache & renderer (desktop + motion allowed)
    const frames = new Map<number, CachedFrame>();
    const bitmaps = new Map<number, ImageBitmap>();
    const bitmapLru: number[] = [];
    const decodingInFlight = new Set<number>();
    const MAX_BITMAP_LRU = 56;
    const MAX_DECODE_IN_FLIGHT = 8;

    let videoWidth = 1280;
    let videoHeight = 720;
    let totalFrames = TOTAL_FRAMES;
    let maxFrameIndex = MAX_FRAME_INDEX;
    let playhead = 0;
    let blendProgress = 0;
    let lastDrawKey = "";
    let lastFrameTime = performance.now();
    let sceneEnabled = false;
    let imageBlendMode = false;
    let heroImg: HTMLImageElement | null = null;
    let storyImg: HTMLImageElement | null = null;
    let workers: Worker[] = [];
    let decoder: VideoDecoder | null = null;
    let fallbackVideo: HTMLVideoElement | null = null;
    let abortController: AbortController | null = null;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { alpha: false }) ?? null;

    const resizeCanvas = () => {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = canvas.clientWidth || window.innerWidth;
      const ch = canvas.clientHeight || window.innerHeight;
      const bw = Math.round(cw * dpr);
      const bh = Math.round(ch * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
        lastDrawKey = "";
      }
    };

    const drawRectWithFeather = (
      img: CanvasImageSource,
      dx: number,
      dy: number,
      dw: number,
      dh: number,
      cw: number,
      edgeColor: string,
    ) => {
      if (!ctx) return;
      ctx.drawImage(img, dx, dy, dw, dh);
      const featherW = dw * 0.06;
      if (dx > 1) {
        const gLeft = ctx.createLinearGradient(dx, 0, dx + featherW, 0);
        gLeft.addColorStop(0, edgeColor);
        gLeft.addColorStop(1, "rgba(233,230,225,0)");
        ctx.fillStyle = gLeft;
        ctx.fillRect(dx, dy, featherW, dh);
      }
      if (dx + dw < cw - 1) {
        const rightEdge = dx + dw;
        const gRight = ctx.createLinearGradient(rightEdge - featherW, 0, rightEdge, 0);
        gRight.addColorStop(0, "rgba(233,230,225,0)");
        gRight.addColorStop(1, edgeColor);
        ctx.fillStyle = gRight;
        ctx.fillRect(rightEdge - featherW, dy, featherW, dh);
      }
    };

    const drawImageBlendFrame = (progress: number) => {
      if (!canvas || !ctx || !sceneEnabled || !heroImg) return;
      const cw = canvas.width;
      const ch = canvas.height;
      if (!cw || !ch) return;

      const drawKey = `blend|${progress.toFixed(3)}|${cw}x${ch}`;
      if (drawKey === lastDrawKey) return;
      lastDrawKey = drawKey;

      const bg = "rgb(233,230,225)";
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.globalAlpha = 1;
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cw, ch);

      const storyMix = easeInOutCubic(clamp((progress - 0.22) / 0.26, 0, 1));
      const heroAlpha = 1 - storyMix;

      if (heroAlpha > 0.01 && heroImg.naturalWidth > 0) {
        const aspect = heroImg.naturalWidth / heroImg.naturalHeight;
        const boxH0 = Math.max((cw * 900) / 1440, ch);
        let r0w: number;
        let r0h: number;
        if (cw / boxH0 > aspect) {
          r0w = cw;
          r0h = cw / aspect;
        } else {
          r0h = boxH0;
          r0w = boxH0 * aspect;
        }
        const zoom = 1 + clamp(progress / 0.45, 0, 1) * 0.06;
        const dw = r0w * zoom;
        const dh = r0h * zoom;
        const dx = (cw - dw) / 2;
        const dy = -(dh - r0h) * 0.25;

        ctx.globalAlpha = heroAlpha;
        drawRectWithFeather(heroImg, dx, dy, dw, dh, cw, bg);
      }

      if (storyMix > 0.01 && storyImg && storyImg.naturalWidth > 0) {
        const aspect = storyImg.naturalWidth / storyImg.naturalHeight;
        const zoom = 1.04 - clamp((progress - 0.22) / 0.78, 0, 1) * 0.04;
        const dh = ch * zoom;
        const dw = dh * aspect;
        const dx = (cw - dw) / 2;
        const dy = (ch - dh) / 2;

        ctx.globalAlpha = storyMix;
        drawRectWithFeather(storyImg, dx, dy, dw, dh, cw, bg);
      }

      ctx.globalAlpha = 1;
    };

    const startImageBlendPipeline = () => {
      imageBlendMode = true;
      document.body.classList.add("video-bg");

      const hImg = new Image();
      const sImg = new Image();
      heroImg = hImg;
      storyImg = sImg;

      hImg.onload = () => {
        if (destroyed) return;
        sceneEnabled = true;
        resizeCanvas();
        drawImageBlendFrame(blendProgress);
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (!destroyed) {
              document.body.classList.add("scene-on");
            }
          });
        });
      };

      sImg.onload = () => {
        if (destroyed) return;
        lastDrawKey = "";
        if (sceneEnabled) {
          drawImageBlendFrame(blendProgress);
        }
      };

      hImg.src = HERO_STILL_URL;
      sImg.src = STORY_STILL_URL;
    };

    const touchLru = (idx: number) => {
      const pos = bitmapLru.indexOf(idx);
      if (pos !== -1) bitmapLru.splice(pos, 1);
      bitmapLru.push(idx);
      while (bitmapLru.length > MAX_BITMAP_LRU) {
        const evict = bitmapLru.shift();
        if (evict !== undefined) {
          const bmp = bitmaps.get(evict);
          bmp?.close();
          bitmaps.delete(evict);
        }
      }
    };

    const queueDecode = (idx: number) => {
      if (idx < 0 || idx > maxFrameIndex) return;
      if (bitmaps.has(idx) || decodingInFlight.has(idx)) return;
      if (decodingInFlight.size >= MAX_DECODE_IN_FLIGHT) return;
      const cached = frames.get(idx);
      if (!cached) return;
      decodingInFlight.add(idx);
      createImageBitmap(cached.blob)
        .then((bmp) => {
          decodingInFlight.delete(idx);
          if (destroyed) {
            bmp.close();
            return;
          }
          bitmaps.set(idx, bmp);
          touchLru(idx);
          lastDrawKey = "";
        })
        .catch(() => {
          decodingInFlight.delete(idx);
        });
    };

    const findNearestBitmap = (targetIdx: number): { idx: number; bmp: ImageBitmap } | null => {
      const exact = bitmaps.get(targetIdx);
      if (exact) return { idx: targetIdx, bmp: exact };
      for (let d = 1; d <= 12; d += 1) {
        const lower = bitmaps.get(targetIdx - d);
        if (lower) return { idx: targetIdx - d, bmp: lower };
        const upper = bitmaps.get(targetIdx + d);
        if (upper) return { idx: targetIdx + d, bmp: upper };
      }
      return null;
    };

    const drawSceneFrame = (targetCur: number) => {
      if (!canvas || !ctx || !sceneEnabled) return;
      const cw = canvas.width;
      const ch = canvas.height;
      if (!cw || !ch) return;

      const baseIdx = clamp(Math.floor(targetCur), 0, maxFrameIndex);
      const nextIdx = clamp(baseIdx + 1, 0, maxFrameIndex);
      const blend = targetCur - Math.floor(targetCur);
      const framingT = easeInOutCubic(clamp((targetCur / Math.max(1, maxFrameIndex) - 0.35) / 0.55, 0, 1));

      const drawKey = `${baseIdx}|${blend.toFixed(2)}|${framingT.toFixed(3)}`;
      if (drawKey === lastDrawKey) return;

      const primary = findNearestBitmap(baseIdx);
      if (!primary) return;

      lastDrawKey = drawKey;
      const frameMeta = frames.get(primary.idx) ?? frames.get(0);
      const leftColor = frameMeta?.leftColor ?? "rgb(233,230,225)";
      const rightColor = frameMeta?.rightColor ?? "rgb(233,230,225)";

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.globalAlpha = 1;
      ctx.fillStyle = leftColor;
      ctx.fillRect(0, 0, cw / 2, ch);
      ctx.fillStyle = rightColor;
      ctx.fillRect(cw / 2, 0, cw - cw / 2, ch);

      const aspect = videoWidth / videoHeight;
      const boxH0 = Math.max((cw * 900) / 1440, ch);
      let r0w: number;
      let r0h: number;
      if (cw / boxH0 > aspect) {
        r0w = cw;
        r0h = cw / aspect;
      } else {
        r0h = boxH0;
        r0w = boxH0 * aspect;
      }
      const r0x = (cw - r0w) / 2;
      const r0y = 0;

      const r1h = ch;
      const r1w = ch * aspect;
      const r1x = (cw - r1w) / 2;
      const r1y = 0;

      const dx = r0x + (r1x - r0x) * framingT;
      const dy = r0y + (r1y - r0y) * framingT;
      const dw = r0w + (r1w - r0w) * framingT;
      const dh = r0h + (r1h - r0h) * framingT;

      ctx.drawImage(primary.bmp, dx, dy, dw, dh);
      touchLru(primary.idx);

      if (blend > 0.01 && nextIdx !== baseIdx) {
        const nextBmp = bitmaps.get(nextIdx);
        if (nextBmp) {
          ctx.globalAlpha = blend;
          ctx.drawImage(nextBmp, dx, dy, dw, dh);
          ctx.globalAlpha = 1;
          touchLru(nextIdx);
        }
      }

      const featherW = dw * 0.06;
      if (dx > 1) {
        const gLeft = ctx.createLinearGradient(dx, 0, dx + featherW, 0);
        gLeft.addColorStop(0, leftColor);
        gLeft.addColorStop(1, "rgba(233,230,225,0)");
        ctx.fillStyle = gLeft;
        ctx.fillRect(dx, dy, featherW, dh);
      }
      if (dx + dw < cw - 1) {
        const rightEdge = dx + dw;
        const gRight = ctx.createLinearGradient(rightEdge - featherW, 0, rightEdge, 0);
        gRight.addColorStop(0, "rgba(233,230,225,0)");
        gRight.addColorStop(1, rightColor);
        ctx.fillStyle = gRight;
        ctx.fillRect(rightEdge - featherW, dy, featherW, dh);
      }
    };

    const storeFrame = (index: number, cached: CachedFrame) => {
      if (destroyed || index < 0 || index > maxFrameIndex) return;
      frames.set(index, cached);
      if (index === 0 && !sceneEnabled) {
        sceneEnabled = true;
        resizeCanvas();
        createImageBitmap(cached.blob)
          .then((bmp) => {
            if (destroyed) {
              bmp.close();
              return;
            }
            bitmaps.set(0, bmp);
            touchLru(0);
            drawSceneFrame(playhead);
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                if (!destroyed) {
                  document.body.classList.add("scene-on");
                }
              });
            });
          })
          .catch(() => {});
      }
    };

    const startFallbackCapture = () => {
      if (destroyed || !CUSTOM_VIDEO_URL) {
        startImageBlendPipeline();
        return;
      }
      const vid = document.createElement("video");
      fallbackVideo = vid;
      vid.src = CUSTOM_VIDEO_URL;
      vid.crossOrigin = "anonymous";
      vid.muted = true;
      vid.playsInline = true;
      vid.playbackRate = 0.5;
      vid.style.cssText =
        "position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1;";
      document.body.appendChild(vid);

      const off = document.createElement("canvas");
      const octx = off.getContext("2d", { willReadFrequently: true });

      const onFrame = (_now: number, metadata: { mediaTime: number }) => {
        if (destroyed) return;
        if (Number.isFinite(vid.duration) && vid.duration > 0) {
          totalFrames = Math.max(2, Math.round(vid.duration * 24));
          maxFrameIndex = totalFrames - 1;
        }
        const idx = Math.min(maxFrameIndex, Math.max(0, Math.round(metadata.mediaTime * 24)));
        if (!frames.has(idx) && octx && vid.videoWidth > 0) {
          videoWidth = vid.videoWidth;
          videoHeight = vid.videoHeight;
          if (off.width !== videoWidth || off.height !== videoHeight) {
            off.width = videoWidth;
            off.height = videoHeight;
          }
          octx.drawImage(vid, 0, 0, videoWidth, videoHeight);
          off.toBlob(
            (blob) => {
              if (blob && !destroyed) {
                storeFrame(idx, {
                  blob,
                  leftColor: "rgb(233,230,225)",
                  rightColor: "rgb(233,230,225)",
                });
              }
            },
            "image/jpeg",
            0.95,
          );
        }
        if (!vid.ended && frames.size < totalFrames) {
          vid.requestVideoFrameCallback(onFrame);
        }
      };

      if ("requestVideoFrameCallback" in vid) {
        vid.requestVideoFrameCallback(onFrame);
      }
      void vid.play().catch(() => {
        startImageBlendPipeline();
      });
    };

    const startDesktopVideoPipeline = async () => {
      if (!CUSTOM_VIDEO_URL) {
        startImageBlendPipeline();
        return;
      }

      document.body.classList.add("video-bg");

      const canWebCodecs =
        typeof VideoDecoder !== "undefined" &&
        typeof EncodedVideoChunk !== "undefined" &&
        typeof OffscreenCanvas !== "undefined" &&
        typeof Worker !== "undefined" &&
        typeof ReadableStream !== "undefined";

      if (!canWebCodecs) {
        startFallbackCapture();
        return;
      }

      try {
        await loadScriptOnce(MP4BOX_CDN);
        if (destroyed || !window.MP4Box || !window.DataStream) {
          startFallbackCapture();
          return;
        }

        const workerCount = Math.max(1, Math.min(2, (navigator.hardwareConcurrency || 2) - 1));
        const workerBlob = new Blob([createFrameEncoderWorkerScript()], {
          type: "application/javascript",
        });
        const workerUrl = URL.createObjectURL(workerBlob);
        const pendingPerWorker = new Array<number>(workerCount).fill(0);
        let decodedCount = 0;

        for (let i = 0; i < workerCount; i += 1) {
          const w = new Worker(workerUrl);
          w.onmessage = (ev: MessageEvent<{
            index: number;
            time?: number;
            blob?: Blob;
            leftColor?: string;
            rightColor?: string;
          }>) => {
            pendingPerWorker[i] = Math.max(0, pendingPerWorker[i] - 1);
            const { index, blob, leftColor, rightColor } = ev.data;
            if (blob && leftColor && rightColor) {
              storeFrame(index, { blob, leftColor, rightColor });
            }
            pumpQueue();
          };
          workers.push(w);
        }
        URL.revokeObjectURL(workerUrl);

        const mp4 = window.MP4Box.createFile();
        const chunkQueue: EncodedVideoChunk[] = [];
        let streamDone = false;
        let flushed = false;

        const pumpQueue = () => {
          if (destroyed || !decoder) return;
          const totalPending = pendingPerWorker.reduce((a, b) => a + b, 0);
          while (
            chunkQueue.length > 0 &&
            decoder.decodeQueueSize < 4 &&
            totalPending < workerCount * 3
          ) {
            const nextChunk = chunkQueue.shift();
            if (nextChunk) decoder.decode(nextChunk);
          }
          if (streamDone && chunkQueue.length === 0 && !flushed && decoder.state === "configured") {
            flushed = true;
            void decoder.flush().catch(() => {});
          }
        };

        decoder = new VideoDecoder({
          output: (frame) => {
            const idx = decodedCount++;
            if (destroyed || idx > maxFrameIndex) {
              frame.close();
              return;
            }
            const wIdx = idx % workerCount;
            pendingPerWorker[wIdx] += 1;
            workers[wIdx].postMessage(
              { index: idx, time: frame.timestamp / 1_000_000, frame },
              [frame],
            );
          },
          error: () => {
            if (!sceneEnabled) startFallbackCapture();
          },
        });
        decoder.addEventListener("dequeue", pumpQueue);

        mp4.onReady = (info) => {
          const track = info.videoTracks[0];
          if (!track || !decoder) return;
          videoWidth = track.video.width || 1280;
          videoHeight = track.video.height || 720;
          if (track.nb_samples > 0) {
            totalFrames = track.nb_samples;
            maxFrameIndex = Math.max(1, totalFrames - 1);
          }

          let description: Uint8Array | undefined;
          const trackInfo = mp4.getTrackById(track.id);
          const entry = trackInfo.mdia?.minf?.stbl?.stsd?.entries?.[0];
          if (entry?.avcC && window.DataStream) {
            const ds = new window.DataStream(undefined, 0, window.DataStream.BIG_ENDIAN);
            entry.avcC.write(ds);
            description = new Uint8Array(ds.buffer, 8);
          }

          decoder.configure({
            codec: track.codec,
            codedWidth: videoWidth,
            codedHeight: videoHeight,
            description,
            hardwareAcceleration: "prefer-software",
          });

          mp4.setExtractionOptions(track.id, null, { nbSamples: 12 });
          mp4.start();
        };

        mp4.onSamples = (_id, _user, samples) => {
          for (const s of samples) {
            const timestamp = (s.cts / s.timescale) * 1_000_000;
            const duration = (s.duration / s.timescale) * 1_000_000;
            chunkQueue.push(
              new EncodedVideoChunk({
                type: s.is_sync ? "key" : "delta",
                timestamp,
                duration,
                data: s.data,
              }),
            );
          }
          pumpQueue();
        };

        abortController = new AbortController();
        const res = await fetch(CUSTOM_VIDEO_URL, { mode: "cors", signal: abortController.signal });
        if (!res.body) throw new Error("No response stream");

        const reader = res.body.getReader();
        let offset = 0;
        while (!destroyed) {
          const { done, value } = await reader.read();
          if (done) {
            streamDone = true;
            mp4.flush();
            pumpQueue();
            break;
          }
          const buf = value.buffer.slice(
            value.byteOffset,
            value.byteOffset + value.byteLength,
          ) as ArrayBuffer & { fileStart: number };
          buf.fileStart = offset;
          offset += value.byteLength;
          mp4.appendBuffer(buf);
        }
      } catch {
        if (!destroyed && !sceneEnabled) {
          startFallbackCapture();
        }
      }
    };

    if (!isPhone() && !prefersReducedMotion) {
      void startDesktopVideoPipeline();
    }

    // Story + scroll UI sync
    const syncScrollUi = () => {
      const sy = window.scrollY;
      const vh = window.innerHeight || 1;
      const phone = isPhone();

      document.body.classList.toggle("scrolled", sy > vh * 0.35);

      const partnersEl = partnersRef.current;
      if (partnersEl) {
        const rect = partnersEl.getBoundingClientRect();
        document.body.classList.toggle("at-end", rect.top <= vh * 0.55);
      }

      if (wordmarkRef.current && !phone && !prefersReducedMotion) {
        const shift = -40 * Math.min(1, sy / vh);
        wordmarkRef.current.style.transform = `translateY(${shift.toFixed(2)}%)`;
      } else if (wordmarkRef.current) {
        wordmarkRef.current.style.transform = "";
      }

      const walkEl = document.getElementById("walk");
      if (!walkEl || phone) return;

      const walkRect = walkEl.getBoundingClientRect();
      const maxTravel = Math.max(1, walkEl.offsetHeight - vh);
      const p = clamp(-walkRect.top / maxTravel, 0, 1);

      let a1 = 0;
      let a2 = 0;
      if (prefersReducedMotion) {
        a1 = p < 0.5 ? 1 : 0;
        a2 = p >= 0.5 ? 1 : 0;
      } else {
        a1 = clamp((p - 0.2) / 0.06) * (1 - clamp((p - 0.43) / 0.06));
        a2 = clamp((p - 0.64) / 0.08);
      }

      const applyPanel = (el: HTMLElement | null, alpha: number, fromRight: boolean) => {
        if (!el) return;
        el.style.opacity = alpha.toFixed(3);
        el.style.pointerEvents = alpha > 0.25 ? "auto" : "none";
        if (prefersReducedMotion) return;

        const eased = easeInOutCubic(alpha);
        const labelEl = el.querySelector<HTMLElement>(".novu-panel-label");
        if (labelEl) {
          const dir = fromRight ? 16 : -16;
          labelEl.style.transform = `translateX(${((1 - eased) * dir).toFixed(2)}px)`;
        }
        el.querySelectorAll<HTMLElement>(".novu-panel-heading .novu-line > span").forEach(
          (line, idx) => {
            const pct = (1 - eased) * (105 + idx * 20);
            line.style.transform = `translateY(${pct.toFixed(2)}%)`;
          },
        );
        const bodyEl = el.querySelector<HTMLElement>(".novu-panel-body");
        if (bodyEl) {
          bodyEl.style.transform = `translateY(${((1 - eased) * 24).toFixed(2)}px)`;
        }
      };

      applyPanel(panel1Ref.current, a1, true);
      applyPanel(panel2Ref.current, a2, false);

      const dashes = dashesRef.current;
      if (dashes) {
        dashes.style.opacity = Math.max(a1, a2).toFixed(3);
        dashes.style.left =
          sceneEnabled && a1 >= a2 ? "calc(860 * var(--u))" : "calc(140 * var(--u))";
      }
      if (dash1FillRef.current) {
        dash1FillRef.current.style.transform = `scaleX(${clamp((p - 0.2) / 0.35).toFixed(3)})`;
      }
      if (dash2FillRef.current) {
        dash2FillRef.current.style.transform = `scaleX(${clamp((p - 0.55) / 0.45).toFixed(3)})`;
      }
    };

    // Main animation loop (pauses when tab hidden; skips idle layout reads when scroll & playhead are settled)
    let rafId = 0;
    let lastSyncedScrollY = -1;
    let cachedTarget = 0;

    const tick = (now: number) => {
      if (destroyed) return;
      rafId = window.requestAnimationFrame(tick);
      if (document.hidden) return;

      lenisRef.current?.raf(now);

      const currentScrollY = window.scrollY;
      const scrollChanged = currentScrollY !== lastSyncedScrollY;
      if (scrollChanged) {
        lastSyncedScrollY = currentScrollY;
        syncScrollUi();
      }

      if (sceneEnabled && stageRef.current && !isPhone() && !prefersReducedMotion) {
        if (scrollChanged) {
          const vh = window.innerHeight || 1;
          const stageRect = stageRef.current.getBoundingClientRect();
          const stageSpan = Math.max(1, stageRef.current.offsetHeight - vh);
          cachedTarget = clamp(-stageRect.top / stageSpan, 0, 1);
        }

        const dt = Math.min(64, Math.max(1, now - lastFrameTime));
        lastFrameTime = now;
        const k = lenisRef.current ? 0.6 : 0.25;
        const factor = 1 - Math.pow(1 - k, dt / 16.7);

        if (imageBlendMode) {
          if (scrollChanged || Math.abs(cachedTarget - blendProgress) > 0.001 || !lastDrawKey) {
            if (Math.abs(cachedTarget - blendProgress) <= 0.001) {
              blendProgress = cachedTarget;
            } else {
              blendProgress += (cachedTarget - blendProgress) * factor;
            }
            drawImageBlendFrame(blendProgress);
          }
        } else {
          const target = clamp(cachedTarget / 0.85, 0, 1) * maxFrameIndex;
          const needsEase = Math.abs(target - playhead) > 0.02;
          if (scrollChanged || needsEase || !lastDrawKey) {
            if (!needsEase) {
              playhead = target;
            } else {
              playhead += (target - playhead) * factor;
            }

            const startIdx = Math.floor(Math.min(playhead, target)) - 4;
            const endIdx = Math.ceil(Math.max(playhead, target)) + 14;
            for (let i = startIdx; i <= endIdx; i += 1) {
              queueDecode(i);
            }

            drawSceneFrame(playhead);
          }
        }
      }
    };
    rafId = window.requestAnimationFrame(tick);

    // Partners track: drag-to-scroll, viewport-gated auto-drift, passive progress bar
    const track = trackRef.current;
    const trackFill = trackFillRef.current;
    let driftActive = !prefersReducedMotion;
    let trackVisible = false;
    let lastDriftTime = performance.now();
    let driftRaf = 0;
    let isPointerDown = false;
    let startX = 0;
    let startScroll = 0;

    const updateTrackBar = () => {
      if (!track || !trackFill) return;
      const maxScroll = Math.max(1, track.scrollWidth - track.clientWidth);
      const visibleFrac = clamp(track.clientWidth / Math.max(1, track.scrollWidth), 0.1, 1);
      const scrollFrac = clamp(track.scrollLeft / maxScroll, 0, 1);
      const widthFrac = visibleFrac + (1 - visibleFrac) * scrollFrac;
      trackFill.style.width = `${(widthFrac * 100).toFixed(2)}%`;
    };
    updateTrackBar();

    const stopDrift = () => {
      driftActive = false;
      if (driftRaf) {
        window.cancelAnimationFrame(driftRaf);
        driftRaf = 0;
      }
    };

    const driftLoop = (now: number) => {
      if (destroyed || !driftActive || !trackVisible) {
        driftRaf = 0;
        return;
      }
      const dt = Math.min(48, now - lastDriftTime);
      lastDriftTime = now;
      if (track && !isPointerDown && !document.hidden) {
        const half = track.scrollWidth / 2;
        if (half > 0) {
          track.scrollLeft = (track.scrollLeft + dt * 0.03) % half;
        }
      }
      driftRaf = window.requestAnimationFrame(driftLoop);
    };

    const startDriftIfNeeded = () => {
      if (destroyed || !driftActive || !trackVisible || driftRaf) return;
      lastDriftTime = performance.now();
      driftRaf = window.requestAnimationFrame(driftLoop);
    };

    const trackObserver =
      track && typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              trackVisible = Boolean(entries[0]?.isIntersecting);
              if (trackVisible) {
                startDriftIfNeeded();
              } else if (driftRaf) {
                window.cancelAnimationFrame(driftRaf);
                driftRaf = 0;
              }
            },
            { threshold: 0.05 },
          )
        : null;
    if (track && trackObserver) {
      trackObserver.observe(track);
    }

    const onTrackScroll = () => {
      updateTrackBar();
    };
    track?.addEventListener("scroll", onTrackScroll, { passive: true });

    const onTrackPointerDown = (e: PointerEvent) => {
      if (!track) return;
      stopDrift();
      isPointerDown = true;
      wasDraggedRef.current = false;
      startX = e.clientX;
      startScroll = track.scrollLeft;
      track.classList.add("is-dragging");
    };

    const onWindowPointerMove = (e: PointerEvent) => {
      if (!isPointerDown || !track) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 6) {
        wasDraggedRef.current = true;
      }
      track.scrollLeft = startScroll - dx;
    };

    const onWindowPointerUp = () => {
      if (!isPointerDown || !track) return;
      isPointerDown = false;
      track.classList.remove("is-dragging");
      window.setTimeout(() => {
        wasDraggedRef.current = false;
      }, 50);
    };

    track?.addEventListener("pointerdown", onTrackPointerDown);
    track?.addEventListener("wheel", stopDrift, { passive: true });
    track?.addEventListener("touchstart", stopDrift, { passive: true });
    window.addEventListener("pointermove", onWindowPointerMove);
    window.addEventListener("pointerup", onWindowPointerUp);

    // Spacebar triggers Exambar jump
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        const active = document.activeElement?.tagName;
        if (
          active === "INPUT" ||
          active === "TEXTAREA" ||
          active === "SELECT" ||
          active === "BUTTON" ||
          active === "A"
        ) {
          return;
        }
        e.preventDefault();
        triggerExambarJump();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    const onResize = () => {
      lastSyncedScrollY = -1;
      updateVw();
      fitWordmark();
      resizeCanvas();
      loadStillsIfNeeded();
      updateTrackBar();
      if (imageBlendMode && sceneEnabled) {
        lastDrawKey = "";
        drawImageBlendFrame(blendProgress);
      }
    };
    window.addEventListener("resize", onResize);

    return () => {
      destroyed = true;
      clearOpeningTimers();
      window.cancelAnimationFrame(rafId);
      window.cancelAnimationFrame(driftRaf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointermove", onWindowPointerMove);
      window.removeEventListener("pointerup", onWindowPointerUp);
      track?.removeEventListener("scroll", onTrackScroll);
      track?.removeEventListener("pointerdown", onTrackPointerDown);
      track?.removeEventListener("wheel", stopDrift);
      track?.removeEventListener("touchstart", stopDrift);
      trackObserver?.disconnect();
      abortController?.abort();
      workers.forEach((w) => w.terminate());
      try {
        decoder?.close();
      } catch {}
      bitmaps.forEach((bmp) => bmp.close());
      bitmaps.clear();
      frames.clear();
      fallbackVideo?.remove();
      lenisRef.current?.destroy();
      lenisRef.current = null;
      document.body.classList.remove("novu-active", "pre", "scrolled", "at-end", "scene-on", "video-bg");
    };
  }, []);

  return (
    <div className="novu-page" id="top">
      <div aria-hidden="true" className="novu-grain" />
      <div aria-hidden="true" className="novu-vignette" />

      {/* Sub-navigation bar below global #main-header */}
      <nav aria-label="HSK Studio Controls" className="novu-nav">
        <Link className="novu-pill novu-nav-left" href={primaryExamHref} prefetch={false}>
          <span className="novu-pill-text">START MOCK</span>
          <span className="novu-pill-circle">
            <svg viewBox="0 0 10 10" fill="currentColor">
              <path d="M2.5 1.2 L9 5 L2.5 8.8 z" />
            </svg>
          </span>
        </Link>

        <div className="novu-label novu-nav-center">
          {mode === "category" && activeCategory ? activeCategory.name : "HSK 1–6 EXAM STUDIO"}
        </div>

        <a
          className="novu-pill novu-nav-right"
          href="#partners"
          onClick={(e) => {
            e.preventDefault();
            scrollToTarget("#partners");
          }}
        >
          <span className="novu-pill-text">VIEW EXAM CATALOG</span>
          <span className="novu-pill-circle">
            <svg viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <line x1="3.4" y1="2" x2="3.4" y2="8" />
              <line x1="6.6" y1="2" x2="6.6" y2="8" />
            </svg>
          </span>
        </a>
      </nav>

      {/* Fixed Bottom Bar */}
      <div className="novu-bar">
        <a
          className="novu-pill novu-bar-roadmap"
          href="#walk"
          onClick={(e) => {
            e.preventDefault();
            scrollToTarget("#walk");
          }}
        >
          <span className="novu-pill-text">HSK PATHWAY</span>
          <span className="novu-pill-circle">
            <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
              <circle cx="3" cy="3" r="1.4" />
              <circle cx="9" cy="9" r="1.4" />
              <path d="M4.2 3.2 C7.5 3.2 4.5 8.8 7.8 8.8" />
            </svg>
          </span>
        </a>

        <button
          aria-label="Random HSK exam"
          className="novu-bar-fox"
          onClick={handleRandomShowcase}
          type="button"
        >
          <svg viewBox="0 0 28 28" fill="none">
            <rect x="4" y="4" width="20" height="20" rx="5" fill="#0b0b0b" />
            <rect x="7" y="9" width="14" height="3.2" rx="1.6" fill="#ff5a1f" />
            <path
              d="M14 13.5 V20.5 M9.5 16 H18.5 M10.5 20.5 L14 16.5 L17.5 20.5"
              stroke="#e9e6e1"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        <div className="novu-switch">
          <span className="novu-switch-hint">PRESS</span>
          <button
            className="novu-exambar-key"
            onClick={triggerExambarJump}
            ref={exambarBtnRef}
            type="button"
          >
            EXAMBAR
          </button>
          <span className="novu-switch-hint">TO SWITCH</span>
        </div>

        <Link className="novu-label novu-bar-index" href="/vocabulary" prefetch={false}>
          VOCABULARY LAB
          <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2.5 9.5 L9.5 2.5 M4 2.5 H9.5 V8" />
          </svg>
        </Link>

        <div aria-hidden="true" className="novu-dots novu-bar-dots">
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
      </div>

      {/* Stage: Hero + Story share one scroll-scrubbed 3D studio scene */}
      <div className="novu-stage" ref={stageRef}>
        <div className="novu-scene">
          <canvas ref={canvasRef} />
        </div>

        {/* Section 1: Hero */}
        <section className="novu-hero">
          <div className="novu-hero-frame">
            <img
              alt="Mandario Chinese language student in cream mandarin-collar jacket and matte-black listening headphones"
              className="novu-hero-still"
              ref={heroStillRef}
            />

            <h1 aria-label="Mandario HSK Exams" className="novu-wordmark" ref={wordmarkRef}>
              <span className="novu-wm-part1" ref={wmPart1Ref}>
                {renderChars(wmLeftText)}
              </span>
              <svg aria-hidden="true" className="novu-wm-reg" viewBox="0 0 70 70" fill="none">
                <circle cx="35" cy="35" r="31" stroke="currentColor" strokeWidth="7" />
                <path
                  d="M25 49V21H36.8C43.2 21 47 24.4 47 29.8C47 34 44.6 36.8 40.5 38L47.8 49H41.2L34.8 39H30.5V49H25ZM30.5 34H36.2C39.6 34 41.4 32.4 41.4 29.8C41.4 27.2 39.6 25.8 36.2 25.8H30.5V34Z"
                  fill="currentColor"
                />
              </svg>
              <span className="novu-wm-part2" ref={wmPart2Ref}>
                {renderChars(wmRightText)}
              </span>
            </h1>

            <div className="novu-copy novu-copy-1">
              <span className="novu-line">
                <span>
                  <strong>OFFICIAL TIMED,</strong> READY
                </span>
              </span>
              <span className="novu-line">
                <span>TO BENCHMARK YOUR</span>
              </span>
              <span className="novu-line">
                <span>MANDARIN</span>
              </span>
            </div>

            <div className="novu-copy novu-copy-2">
              <span className="novu-line">
                <span>
                  {mode === "category" && activeCategory ? "FOCUSED TRACK" : "MASTER ALL"}
                </span>
              </span>
              <span className="novu-line">
                <span>
                  <strong>
                    {mode === "category" && activeCategory
                      ? activeCategory.name.toUpperCase()
                      : "HSK 1–6 LEVELS"}
                  </strong>
                </span>
              </span>
              <span className="novu-line">
                <span>WITH AUDIO &amp; PINYIN</span>
              </span>
            </div>

            <div className="novu-label novu-tag">
              <span>HSK2026.</span>
              <svg
                aria-hidden="true"
                className="novu-tag-arrow"
                viewBox="0 0 46 8"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M0 4 H44 M40 1 L44 4 L40 7" />
              </svg>
            </div>
          </div>
        </section>

        {/* Section 2: Story */}
        <section className="novu-story" id="walk">
          <div className="novu-stick">
            <div className="novu-story-frame">
              <div className="novu-story-still-wrap">
                <img alt="" aria-hidden="true" className="novu-story-still-bg" ref={storyStillBgRef} />
                <img
                  alt="Full-body walking Mandario Chinese language student in cream mandarin-collar jacket holding an HSK notebook"
                  className="novu-story-still"
                  ref={storyStillRef}
                />
              </div>

              <article className="novu-panel novu-panel-1" ref={panel1Ref}>
                <div className="novu-panel-label">01 /</div>
                <h2 className="novu-panel-heading">
                  <span className="novu-line">
                    <span>TIMED MOCKS, BUT</span>
                  </span>
                  <span className="novu-line">
                    <span>BUILT FOR FLUENCY</span>
                  </span>
                </h2>
                <p className="novu-panel-body">
                  Train with official-style <span className="novu-accent">HSK</span> exam rooms
                  featuring section timers, listening audio labs, and automatic local progress
                  recovery.
                </p>
              </article>

              <article className="novu-panel novu-panel-2" ref={panel2Ref}>
                <div className="novu-panel-label">02 /</div>
                <h2 className="novu-panel-heading">
                  <span className="novu-line">
                    <span>MASTER THE</span>
                  </span>
                  <span className="novu-line">
                    <span>FULL PATHWAY</span>
                  </span>
                </h2>
                <p className="novu-panel-body">
                  Move from 150 beginner characters to advanced fluency. Review every{" "}
                  <span className="novu-accent">MANDARIO</span> attempt with instant pinyin and
                  grammar breakdowns.
                </p>
              </article>

              <div aria-hidden="true" className="novu-dashes" ref={dashesRef}>
                <div className="novu-dash">
                  <span ref={dash1FillRef} />
                </div>
                <div className="novu-dash">
                  <span ref={dash2FillRef} />
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Section 3: HSK Level Showcase Carousel + Live Exam Catalog + Footer */}
      <section className="novu-partners" id="partners" ref={partnersRef}>
        <div className="novu-partners-head">
          <div className="novu-sec-label">03 /</div>
          <h2 className="novu-sec-title">
            HSK
            <br />
            LEVELS
          </h2>
        </div>

        <HskDepthExplorer active={selectedLevel} onLevelChange={setSelectedLevel} />

        {/* Live Mandario HSK Exam Catalog */}
        {mode === "category" ? <div className="novu-catalog" id="exam-catalog">
          <div className="novu-catalog-top">
            <div>
              <div className="novu-sec-label">04 / EXAM DIRECTORY</div>
              <h2 className="novu-sec-title">
                {mode === "category" && activeCategory ? activeCategory.name : `HSK ${selectedLevel + 1} EXAMS`}
              </h2>
              <p className="novu-catalog-sub">
                {mode === "category" && activeCategory
                  ? activeCategory.description
                  : "Sign in for full access to every HSK exam, quiz, and vocabulary practice activity."}
              </p>
            </div>
            {mode === "category" ? (
              <Link className="novu-cat-link" href="/hsk-exams" prefetch={false}>
                ← All HSK Exams
              </Link>
            ) : null}
          </div>

          <div className="novu-filter-bar">
            <Link
              className="novu-filter-pill"
              href="/hsk-exams"
            prefetch={false}>
              All Levels
            </Link>
            {allCategories.map((category) => (
              <Link
                className={`novu-filter-pill ${
                  activeCategorySlug === category.slug ? "is-active" : ""
                }`}
                href={`/hsk-exams/${category.slug}`}
                key={category.id}
              prefetch={false}>
                {category.name}
              </Link>
            ))}
          </div>

          <div className="novu-cat-stack">
            <div aria-live="polite">
              <h3>HSK {selectedLevel + 1}</h3>
              <p className="novu-catalog-sub">{levelExams.length} {levelExams.length === 1 ? "exam" : "exams"} available{mode === "category" ? " in this category" : ""}</p>
              {levelExams.length ? <div className="novu-exam-grid">
                {levelExams.map(exam => <HskExamDeckCard exam={exam} key={exam.id} />)}
              </div> : <p className="novu-catalog-sub">No exams at this level{mode === "category" ? " in this category" : ""} yet. Choose another level or <Link href="/hsk-exams#partners" prefetch={false}>browse all levels</Link>.</p>}
            </div>
          </div>
        </div> : null}

        {/* Footer */}
        <footer className="novu-foot">
          <div className="novu-foot-quote-wrap">
            <p className="novu-foot-quote">
              WE LISTEN, WE READ,
              <br />
              WE PRACTICE. WE PASS.
            </p>
            <p className="novu-foot-manifest">Mandario HSK Exam Studio</p>
          </div>

          <p className="novu-foot-connect">
            STUDY
            <br />
            WITH
            <br />
            US
          </p>

          <div className="novu-foot-col">
            <Link href="/hsk-exams" prefetch={false}>
              All HSK Exams <span>↗</span>
            </Link>
            <Link href="/exam/free-hsk-1-mock" prefetch={false}>
              Free HSK 1 Mock <span>↗</span>
            </Link>
            <Link href="/quizzes" prefetch={false}>
              Skill Quizzes <span>↗</span>
            </Link>
            <Link href="/vocabulary" prefetch={false}>
              Vocabulary Studio <span>↗</span>
            </Link>
          </div>

          <div className="novu-foot-col">
            <Link href="/profile" prefetch={false}>
              Learner Profile <span>↗</span>
            </Link>
            <Link href="/" prefetch={false}>
              Mandario Home <span>↗</span>
            </Link>
          </div>
        </footer>

        <div className="novu-legal">
          <span className="novu-legal-mute">© 2026 • MANDARIO LABS</span>
          <span>
            <span className="novu-legal-mute">CRAFTED FOR</span> HSK 1–6 LEARNERS
          </span>
          <span className="novu-legal-space" />
          <Link className="novu-legal-link" href="/hsk-exams" prefetch={false}>
            HSK EXAMS
          </Link>
          <Link className="novu-legal-link" href="/profile" prefetch={false}>
            YOUR DASHBOARD
          </Link>
          <div aria-hidden="true" className="novu-dots">
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
        </div>
      </section>
    </div>
  );
}
