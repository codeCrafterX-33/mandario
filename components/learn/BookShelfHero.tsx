"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Hand } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChineseLesson } from "@/lib/chinese-course-types";
import type { CourseLessonPreview } from "@/lib/course-preview";
import type { CourseResume } from "@/lib/course-resume";
import {
  COURSE_PROGRESS_KEY,
  CourseProgress,
  completedLessonSteps,
  readCourseProgress,
} from "@/lib/chinese-course-progress";
import "./book-shelf.css";
import { advanceShelf, bookPose, mod, shelfDistance, smoothstep } from "@/mobile/src/features/learn/shelfMath";

const COVER_ART_URL =
  "/images/mandario/learn-study-painting.webp";

const INK_BLOBS = [
  { cx: 150, cy: 330, delay: 0 },
  { cx: 340, cy: 600, delay: 120 },
  { cx: 250, cy: 120, delay: 220 },
  { cx: 90, cy: 760, delay: 300 },
  { cx: 400, cy: 250, delay: 360 },
  { cx: 260, cy: 860, delay: 420 },
  { cx: 230, cy: 470, delay: 180 },
] as const;

type ShelfTab = {
  id: string;
  label: string;
  unit: number;
  lessonIndex: number;
};

function detectLowEndDevice(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  if (nav.connection?.saveData) return true;
  if (typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency <= 2) {
    return true;
  }
  if (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 2) {
    return true;
  }
  return false;
}

export type ShelfVolumeMeta = {
  href?: string;
  ctaLabel: string;
  badgeText: string;
  spineTag: string;
  captionMeta?: string;
  previewLabel?: string;
  isSoon?: boolean;
};

export type RevisionShelfBook = Pick<ChineseLesson,
  "slug" | "number" | "unitNumber" | "title" | "chinese" | "pinyin" | "color"
>;

type ShelfBook = CourseLessonPreview | RevisionShelfBook;

export function BookShelfHero({
  lessons,
  topBadge = "ELEMENTARY COMPREHENSIVE I",
  brandZh = "发展汉语 · 初级综合",
  liveBadge,
  volumeMeta,
  theme = "paper",
  revisionShelf,
  lastStudiedSlug,
  resume,
  initialProgress,
}: {
  lessons: ShelfBook[];
  topBadge?: string;
  brandZh?: string;
  liveBadge?: string;
  volumeMeta?: Record<string, ShelfVolumeMeta>;
  theme?: "paper" | "dark";
  revisionShelf?: "levels" | "notebooks";
  lastStudiedSlug?: string;
  resume?: CourseResume | null;
  initialProgress?: CourseProgress;
}) {
  const router = useRouter();
  const count = lessons.length;
  const notebooks = revisionShelf === "notebooks";
  const singleVolume = revisionShelf === "levels" && count === 1;
  const initialIndex = Math.max(0, lessons.findIndex(l => l.slug === (resume?.lessonSlug ?? lastStudiedSlug)));
  const repeatFactor = Math.max(3, Math.ceil(18 / Math.max(count, 1)));
  const totalCopies = singleVolume ? 1 : count * repeatFactor;
  const shelfTabs = useMemo<ShelfTab[]>(() => {
    if (volumeMeta && !notebooks) {
      return [
        { id: "all", label: "ALL / 全部", unit: 0, lessonIndex: 0 },
        ...lessons.map((l, idx) => ({
          id: l.slug,
          label: revisionShelf ? l.title : `HSK ${l.number}`,
          unit: l.unitNumber,
          lessonIndex: idx,
        })),
      ];
    }
    const distinctUnits = Array.from(new Set(lessons.map((l) => l.unitNumber))).sort(
      (a, b) => a - b,
    );
    if (distinctUnits.length > 1) {
      return [
        { id: "all", label: "ALL / 全部", unit: 0, lessonIndex: 0 },
        ...distinctUnits.map((u) => {
          const unitLessons = lessons.filter((l) => l.unitNumber === u);
          const first = unitLessons[0]?.number ?? 1;
          const last = unitLessons[unitLessons.length - 1]?.number ?? first;
          return {
            id: `u${u}`,
            label: `UNIT ${u} · L${first}–${last}`,
            unit: u,
            lessonIndex: Math.max(0, lessons.findIndex((l) => l.unitNumber === u)),
          };
        }),
      ];
    }
    return [
      { id: "all", label: "ALL / 全部", unit: 0, lessonIndex: 0 },
      ...lessons.map((l, idx) => ({
        id: l.slug,
        label: `L${l.number} · ${l.chinese}`,
        unit: l.unitNumber,
        lessonIndex: idx,
      })),
    ];
  }, [lessons, notebooks, revisionShelf, volumeMeta]);
  const computedLiveBadge =
    liveBadge ??
    (count > 1
      ? `LESSONS ${lessons[0]?.number ?? 1}–${lessons[count - 1]?.number ?? count} LIVE`
      : `LESSON ${lessons[0]?.number ?? 1} LIVE`);
  const virtualBooks = useMemo(
    () =>
      Array.from({ length: totalCopies }, (_, v) => ({
        v,
        lessonIndex: v % count,
        lesson: lessons[v % count],
      })),
    [lessons, count, totalCopies],
  );

  const heroRef = useRef<HTMLElement | null>(null);
  const shelfRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const probeRef = useRef<HTMLDivElement | null>(null);
  const playRingRef = useRef<HTMLButtonElement | null>(null);
  const tabIndicatorRef = useRef<HTMLSpanElement | null>(null);
  const tabButtonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const tapeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const spineShadeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const coverShadeRefs = useRef<(HTMLDivElement | null)[]>([]);

  const titleMaskRef = useRef<HTMLDivElement | null>(null);
  const subMaskRef = useRef<HTMLDivElement | null>(null);
  const metaMaskRef = useRef<HTMLDivElement | null>(null);

  const detailRef = useRef<HTMLDialogElement | null>(null);
  const detailLineRefs = useRef<(HTMLDivElement | null)[]>([]);
  const blobRefs = useRef<(SVGCircleElement | null)[]>([]);

  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [detailLesson, setDetailLesson] = useState<CourseLessonPreview | null>(null);
  const [progress, setProgress] = useState<CourseProgress>(initialProgress ?? {});
  const [ready, setReady] = useState(initialProgress !== undefined);
  const [lowEnd, setLowEnd] = useState(false);
  const [showSwipeHint, setShowSwipeHint] = useState(false);
  const interactedWithShelf = useRef(false);

  useEffect(() => {
    const shelf = shelfRef.current;
    if (!shelf) return;

    const mobile = window.matchMedia("(max-width: 767px)");
    let timer: number | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (singleVolume || !mobile.matches || entry.intersectionRatio < 0.35) return;
      observer.disconnect();
      if (interactedWithShelf.current) return;
      setShowSwipeHint(true);
      timer = window.setTimeout(() => setShowSwipeHint(false), 5500);
    }, { threshold: 0.35 });
    const updateObservation = () => {
      if (mobile.matches && timer === undefined && !interactedWithShelf.current) observer.observe(shelf);
      else observer.disconnect();
    };
    updateObservation();
    mobile.addEventListener("change", updateObservation);
    return () => {
      mobile.removeEventListener("change", updateObservation);
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [singleVolume]);

  const engineRef = useRef({
    s: singleVolume ? 0 : count + initialIndex, // restore the last studied book in the middle copy
    T: singleVolume ? 0 : count + initialIndex,
    hover: -1,
    active: initialIndex,
    lifts: new Float32Array(totalCopies),
    visibleFlags: new Uint8Array(totalCopies).fill(2),
    mx: 0,
    my: 0,
    tiltX: 0,
    tiltY: 0,
    dragging: false,
    dragStartX: 0,
    dragStartT: 0,
    suppressClick: false,
    isOpen: false,
    isInView: true,
    H: 360,
    ws: 61,
    d: 190,
    gap: 11,
    shelfW: 1200,
    shelfCy: 300,
    reducedMotion: false,
    lowEnd: false,
    rafId: 0,
    lastTs: 0,
    wheelTimer: 0,
    inkRafId: 0,
  });
  const wakeRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (revisionShelf) return;
    try {
      setProgress(initialProgress ?? readCourseProgress(localStorage.getItem(COURSE_PROGRESS_KEY)) );
    } catch {
      setProgress({});
    }
    setReady(true);
  }, [initialProgress, revisionShelf]);

  const swapMaskText = useCallback(
    (container: HTMLDivElement | null, text: string, dir: number) => {
      if (!container) return;
      const reduced = engineRef.current.reducedMotion;
      if (reduced) {
        container.innerHTML = "";
        const span = document.createElement("span");
        span.textContent = text;
        container.appendChild(span);
        return;
      }

      const existing = Array.from(container.children) as HTMLElement[];
      const incoming = document.createElement("span");
      incoming.textContent = text;
      container.appendChild(incoming);

      const d = dir >= 0 ? 1 : -1;
      incoming.animate(
        [
          { transform: `translateY(${d * 105}%)` },
          { transform: "translateY(0%)" },
        ],
        {
          duration: 650,
          easing: "cubic-bezier(.2,.8,.2,1)",
          fill: "both",
        },
      );

      for (const old of existing) {
        if (old.dataset.leaving === "1") continue;
        old.dataset.leaving = "1";
        const anim = old.animate(
          [
            { transform: getComputedStyle(old).transform === "none" ? "translateY(0%)" : getComputedStyle(old).transform },
            { transform: `translateY(${-d * 105}%)` },
          ],
          {
            duration: 650,
            easing: "cubic-bezier(.2,.8,.2,1)",
            fill: "both",
          },
        );
        anim.onfinish = () => old.remove();
      }
    },
    [],
  );

  const updateTabIndicator = useCallback(
    (lessonIdx: number) => {
      const lesson = lessons[lessonIdx];
      const tabIdx = shelfTabs.findIndex((t, idx) =>
        idx === 0
          ? false
          : shelfTabs.some((item) => item.id.startsWith("u"))
            ? lesson && t.unit === lesson.unitNumber
            : t.lessonIndex === lessonIdx,
      );
      const btn = tabButtonRefs.current[tabIdx];
      const ind = tabIndicatorRef.current;
      if (!btn || !ind) return;
      ind.style.width = `${btn.offsetWidth}px`;
      ind.style.top = `${btn.offsetTop}px`;
      ind.style.transform = `translateX(${btn.offsetLeft}px)`;
    },
    [lessons, shelfTabs],
  );

  const setActiveFilm = useCallback(
    (nextIdx: number, dir: number) => {
      const lesson = lessons[nextIdx];
      if (!lesson) return;
      engineRef.current.active = nextIdx;
      setActiveIndex(nextIdx);
      swapMaskText(titleMaskRef.current, lesson.title, dir);
      swapMaskText(
        subMaskRef.current,
        lesson.pinyin ? `${lesson.pinyin.toUpperCase()} / ${lesson.chinese}` : lesson.chinese,
        dir,
      );
      swapMaskText(
        metaMaskRef.current,
        volumeMeta?.[lesson.slug]?.captionMeta ??
          ("minutes" in lesson ? `UNIT ${lesson.unitNumber} · LESSON ${lesson.number} · ${lesson.minutes} MIN` : ""),
        dir,
      );
      updateTabIndicator(nextIdx);
    },
    [lessons, swapMaskText, updateTabIndicator, volumeMeta],
  );

  const openDetail = useCallback(() => {
    const st = engineRef.current;
    if (st.isOpen) return;
    const idx = mod(Math.round(st.s), count);
    const lesson = lessons[idx];
    if (!lesson) return;
    if (revisionShelf) {
      const href = volumeMeta?.[lesson.slug]?.href;
      if (href) router.push(href);
      return;
    }
    if (!("steps" in lesson)) return;
    st.isOpen = true;
    st.T = Math.round(st.T);
    setDetailLesson(lesson);

    const detail = detailRef.current;
    if (!detail) return;

    // Find active tape cover rect
    let activeV = mod(Math.round(st.s), totalCopies);
    let bestDist = Infinity;
    for (let v = 0; v < totalCopies; v++) {
      const r = shelfDistance(v, st.s, totalCopies);
      if (Math.abs(r) < bestDist) {
        bestDist = Math.abs(r);
        activeV = v;
      }
    }
    const tapeEl = tapeRefs.current[activeV];
    const coverEl = tapeEl?.querySelector<HTMLElement>(".bs-cv");
    const rect = coverEl?.getBoundingClientRect();

    for (const blob of blobRefs.current) {
      blob?.setAttribute("r", "0");
    }

    detail.style.visibility = "visible";
    if (!detail.open) detail.showModal();

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const top = rect ? Math.max(0, rect.top) : vh * 0.25;
    const left = rect ? Math.max(0, rect.left) : vw * 0.35;
    const right = rect ? Math.max(0, vw - rect.right) : vw * 0.35;
    const bottom = rect ? Math.max(0, vh - rect.bottom) : vh * 0.25;
    const cx = rect ? rect.left + rect.width / 2 : vw / 2;
    const cy = rect ? rect.top + rect.height / 2 : vh / 2;

    detail.style.transformOrigin = `${cx}px ${cy}px`;

    const dur = st.reducedMotion ? 1 : 950;
    detail.getAnimations().forEach((a) => a.cancel());
    const opening = detail.animate(
      [
        {
          clipPath: `inset(${top}px ${right}px ${bottom}px ${left}px round 4px)`,
          transform: "rotate(-4.5deg)",
        },
        {
          clipPath: "inset(0px 0px 0px 0px round 0px)",
          transform: "rotate(0deg)",
        },
      ],
      {
        duration: dur,
        easing: "cubic-bezier(.76,0,.18,1)",
        fill: "both",
      },
    );

    opening.onfinish = () => {
      // Release the animated clipping layer once open. Keeping it composited
      // can make nested SVG artwork disappear in mobile Safari.
      detail.style.clipPath = "none";
      detail.style.transform = "none";
      opening.cancel();
    };

    detailLineRefs.current.forEach((line, i) => {
      if (!line) return;
      line.getAnimations().forEach((a) => a.cancel());
      line.animate(
        [
          { transform: "translateY(110%)" },
          { transform: "translateY(0%)" },
        ],
        {
          duration: st.reducedMotion ? 1 : 820,
          delay: st.reducedMotion ? 0 : 520 + i * 70,
          easing: "cubic-bezier(.2,.8,.2,1)",
          fill: "both",
        },
      );
    });

    // Ink blot SVG mask reveal (instant on low-end / reduced-motion to avoid heavy SVG filter frames)
    cancelAnimationFrame(st.inkRafId);
    if (st.reducedMotion || st.lowEnd || window.matchMedia("(max-width: 767px)").matches) {
      for (const el of blobRefs.current) {
        el?.setAttribute("r", "720");
      }
      return;
    }
    const startTs = performance.now() + 460;
    const tickInk = (now: number) => {
      const elapsed = now - startTs;
      let allDone = true;
      INK_BLOBS.forEach((b, i) => {
        const el = blobRefs.current[i];
        if (!el) return;
        const p = Math.max(0, Math.min(1, (elapsed - b.delay) / 1150));
        if (p < 1) allDone = false;
        const eased = 1 - Math.pow(1 - p, 3);
        el.setAttribute("r", String(eased * 720));
      });
      if (!allDone && elapsed < 2400 && st.isOpen) {
        st.inkRafId = requestAnimationFrame(tickInk);
      }
    };
    st.inkRafId = requestAnimationFrame(tickInk);
  }, [count, lessons, revisionShelf, router, totalCopies, volumeMeta]);

  const closeDetail = useCallback(() => {
    const st = engineRef.current;
    if (!st.isOpen) return;
    const detail = detailRef.current;
    if (!detail) {
      st.isOpen = false;
      return;
    }

    cancelAnimationFrame(st.inkRafId);

    let activeV = mod(Math.round(st.s), totalCopies);
    let bestDist = Infinity;
    for (let v = 0; v < totalCopies; v++) {
      const r = shelfDistance(v, st.s, totalCopies);
      if (Math.abs(r) < bestDist) {
        bestDist = Math.abs(r);
        activeV = v;
      }
    }
    const coverEl = tapeRefs.current[activeV]?.querySelector<HTMLElement>(".bs-cv");
    const rect = coverEl?.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const top = rect ? Math.max(0, rect.top) : vh * 0.25;
    const left = rect ? Math.max(0, rect.left) : vw * 0.35;
    const right = rect ? Math.max(0, vw - rect.right) : vw * 0.35;
    const bottom = rect ? Math.max(0, vh - rect.bottom) : vh * 0.25;

    const anim = detail.animate(
      [
        {
          clipPath: "inset(0px 0px 0px 0px round 0px)",
          transform: "rotate(0deg)",
        },
        {
          clipPath: `inset(${top}px ${right}px ${bottom}px ${left}px round 4px)`,
          transform: "rotate(-4.5deg)",
        },
      ],
      {
        duration: st.reducedMotion ? 1 : 760,
        easing: "cubic-bezier(.76,0,.18,1)",
        fill: "both",
      },
    );

    anim.onfinish = () => {
      detail.style.visibility = "hidden";
      detail.close();
      detail.getAnimations().forEach((a) => a.cancel());
      st.isOpen = false;
      wakeRef.current();
    };
  }, [totalCopies]);

  const measure = useCallback(() => {
    const probe = probeRef.current;
    const stage = stageRef.current;
    if (!probe || !stage) return;
    const H = probe.getBoundingClientRect().height || 340;
    const ws = H * (notebooks ? 0.112 : 142 / 840);
    // Wider mobile covers give the selected book more room without widening spines.
    const d = H * (notebooks ? 0.64 : 474 / 900) * (window.matchMedia("(max-width: 767px)").matches ? 1.15 : 1);
    const gap = H * 0.032;
    const shelfRect = shelfRef.current?.getBoundingClientRect();
    const st = engineRef.current;
    st.H = H;
    st.ws = ws;
    st.d = d;
    st.gap = gap;
    st.shelfW = shelfRect?.width ?? window.innerWidth;
    st.shelfCy = shelfRect
      ? shelfRect.top + shelfRect.height / 2
      : window.innerHeight / 2;
    stage.style.setProperty("--bs-ws", `${ws}px`);
    shelfRef.current?.style.setProperty("--bs-d", `${d}px`);
    updateTabIndicator(st.active);
    wakeRef.current();
  }, [notebooks, updateTabIndicator]);

  useEffect(() => {
    const st = engineRef.current;
    st.reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    st.lowEnd = detectLowEndDevice();
    setLowEnd(st.lowEnd);

    const tick = (ts: number) => {
      st.rafId = 0;
      if (!st.isInView || document.visibilityState === "hidden") {
        st.lastTs = 0;
        return;
      }

      const dt = st.lastTs ? Math.min(0.05, (ts - st.lastTs) / 1000) : 0.016;
      st.lastTs = ts;

      let needsMoreFrames = false;

      // Spring scroll
      st.s = advanceShelf(st.s, st.T, dt * 1000, st.dragging, st.reducedMotion);
      if (st.s !== st.T) needsMoreFrames = true;

      // Normalize loop
      if (Math.abs(st.s) > count * 4) {
        const shift = Math.trunc(st.s / count) * count;
        st.s -= shift;
        st.T -= shift;
      }

      const nextActive = mod(Math.round(st.s), count);
      if (nextActive !== st.active) {
        setActiveFilm(nextActive, st.T >= st.s ? 1 : -1);
      }

      const W = st.shelfW;
      const shelfCy = st.shelfCy;

      const settled = Math.abs(st.T - st.s) < 0.3;
      const onCover =
        !st.lowEnd &&
        !st.isOpen &&
        settled &&
        Math.abs(st.mx - W / 2) < 0.55 * st.d &&
        Math.abs(st.my - shelfCy) < 0.55 * st.H;

      const targetTiltY = st.lowEnd
        ? 0
        : onCover
          ? ((st.mx - W / 2) / (0.55 * st.d)) * 9
          : ((st.mx - W / 2) / Math.max(1, W)) * 4;
      const targetTiltX = st.lowEnd
        ? 0
        : onCover
          ? (-(st.my - shelfCy) / (st.H / 2)) * 6
          : 0;
      const tiltEase = st.reducedMotion || st.lowEnd ? 1 : 1 - Math.exp(-7 * dt);
      st.tiltY += (targetTiltY - st.tiltY) * tiltEase;
      st.tiltX += (targetTiltX - st.tiltX) * tiltEase;
      if (
        Math.abs(targetTiltY - st.tiltY) > 0.02 ||
        Math.abs(targetTiltX - st.tiltX) > 0.02
      ) {
        needsMoreFrames = true;
      }

      const liftEase = st.reducedMotion ? 1 : 1 - Math.exp(-12 * dt);

      const dimensions = { height: st.H, spine: st.ws, depth: st.d, gap: st.gap };
      for (let v = 0; v < totalCopies; v++) {
        const el = tapeRefs.current[v];
        if (!el) continue;

        const r = shelfDistance(v, st.s, totalCopies);
        const pose = bookPose(r, dimensions);
        const x = pose.x;

        if (Math.abs(x) > W / 2 + 1.5 * st.d) {
          if (st.visibleFlags[v] !== 0) {
            el.style.visibility = "hidden";
            st.visibleFlags[v] = 0;
          }
          continue;
        }
        if (st.visibleFlags[v] !== 1) {
          el.style.visibility = "visible";
          st.visibleFlags[v] = 1;
        }

        const o = pose.open;
        const liftTarget = !st.lowEnd && st.hover === v && Math.abs(r) > 0.5 ? 1 : 0;
        const liftDelta = liftTarget - st.lifts[v];
        if (Math.abs(liftDelta) > 0.002) {
          st.lifts[v] += liftDelta * liftEase;
          needsMoreFrames = true;
        } else {
          st.lifts[v] = liftTarget;
        }
        const lift = st.lifts[v];

        const rotY = -90 * o + st.tiltY * o;
        const rotX = st.tiltX * o;
        const rotZ = pose.roll;
        const z = pose.z;
        const y = pose.y - lift * 0.045 * st.H;

        el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${z.toFixed(2)}px) rotateZ(${rotZ.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;
        el.style.zIndex = String(pose.layer);

        const spShade = spineShadeRefs.current[v];
        const cvShade = coverShadeRefs.current[v];
        if (spShade) spShade.style.opacity = (o * 0.52).toFixed(3);
        if (cvShade) cvShade.style.opacity = ((1 - o) * 0.48).toFixed(3);
      }

      if (playRingRef.current) {
        const ringScale = st.isOpen
          ? 0
          : smoothstep(Math.max(0, 1 - Math.abs(st.T - st.s) * 3));
        playRingRef.current.style.transform = `translate(-50%, -50%) scale(${ringScale.toFixed(3)})`;
        playRingRef.current.style.left = `calc(50% - ${(0.5 * st.d + 6).toFixed(1)}px)`;
        playRingRef.current.style.top = `calc(50% + ${(0.36 * st.H).toFixed(1)}px)`;
      }

      if (needsMoreFrames || st.dragging) {
        st.rafId = requestAnimationFrame(tick);
      } else {
        st.lastTs = 0;
      }
    };

    const wake = () => {
      if (!st.rafId && st.isInView && document.visibilityState === "visible") {
        st.rafId = requestAnimationFrame(tick);
      }
    };
    wakeRef.current = wake;

    // Reset runtime flags on mount (critical for React StrictMode & Next.js client navigation)
    st.rafId = 0;
    st.lastTs = 0;
    st.isInView = true;
    st.visibleFlags.fill(2);

    measure();
    setActiveFilm(initialIndex, 1);
    tick(performance.now());

    const onResize = () => measure();
    const onVisibility = () => {
      if (document.visibilityState === "visible") wake();
    };
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);

    let resizeObserver: ResizeObserver | null = null;
    if (shelfRef.current && typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => measure());
      resizeObserver.observe(shelfRef.current);
    }

    let observer: IntersectionObserver | null = null;
    if (heroRef.current && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          st.isInView = entries.some((entry) => entry.isIntersecting);
          if (st.isInView) wake();
        },
        { threshold: 0.01 },
      );
      observer.observe(heroRef.current);
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.target instanceof Node) || !heroRef.current?.contains(e.target)) return;
      if (e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.tagName === "SELECT")) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (st.isOpen || singleVolume) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        st.T = Math.round(st.T) - 1;
        wake();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        st.T = Math.round(st.T) + 1;
        wake();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      cancelAnimationFrame(st.rafId);
      st.rafId = 0;
      st.lastTs = 0;
      cancelAnimationFrame(st.inkRafId);
      st.inkRafId = 0;
      window.clearTimeout(st.wheelTimer);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("keydown", onKeyDown);
      resizeObserver?.disconnect();
      observer?.disconnect();
    };
  }, [count, totalCopies, measure, setActiveFilm, closeDetail, initialIndex, singleVolume]);

  const jumpToTab = (tab: ShelfTab) => {
    const st = engineRef.current;
    const targetLessonIdx = tab.lessonIndex;
    const currentMod = mod(Math.round(st.T), count);
    let delta = targetLessonIdx - currentMod;
    if (delta > count / 2) delta -= count;
    if (delta < -count / 2) delta += count;
    st.T = Math.round(st.T) + delta;
    wakeRef.current();
  };

  const handleTapeClick = (v: number) => {
    const st = engineRef.current;
    if (st.suppressClick) {
      st.suppressClick = false;
      return;
    }
    const r = shelfDistance(v, st.s, totalCopies);
    if (Math.abs(r) < 0.5) {
      openDetail();
    } else {
      st.T = Math.round(st.T + r);
      wakeRef.current();
    }
  };

  const handleShelfPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = engineRef.current;
    if (st.isOpen || singleVolume) return;
    st.dragging = false;
    st.suppressClick = false;
    st.dragStartX = e.clientX;
    st.dragStartT = st.T;
    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - st.dragStartX;
      if (Math.abs(dx) > 5) {
        st.dragging = true;
        st.suppressClick = true;
      }
      if (st.dragging) {
        st.T = st.dragStartT - dx / (st.ws + st.gap);
        wakeRef.current();
      }
    };
    const onUp = () => {
      if (st.dragging) {
        st.T = Math.round(st.T);
        wakeRef.current();
      }
      st.dragging = false;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const handleShelfWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const st = engineRef.current;
    if (st.isOpen || singleVolume) return;
    // Only capture horizontal wheel gestures so vertical page scrolling stays smooth!
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    st.T += (e.deltaX / (st.ws + st.gap)) * 0.5;
    wakeRef.current();
    window.clearTimeout(st.wheelTimer);
    st.wheelTimer = window.setTimeout(() => {
      st.T = Math.round(st.T);
      wakeRef.current();
    }, 160);
  };

  function lessonHref(book: ShelfBook) {
    return book.slug === resume?.lessonSlug ? resume.href : `/learn/${book.slug}`;
  }

  const activeLesson = lessons[activeIndex] ?? lessons[0];
  const activeDone = activeLesson && "steps" in activeLesson ? completedLessonSteps(activeLesson, progress).length : 0;
  const activeAction = activeDone === 0 ? "START"
    : "steps" in activeLesson && activeDone === activeLesson.steps.length ? "REVIEW" : "CONTINUE";
  const activeVolumeMeta = activeLesson ? volumeMeta?.[activeLesson.slug] : undefined;
  const detailTarget = detailLesson ?? (activeLesson && "steps" in activeLesson ? activeLesson : null);
  const detailVolumeMeta = detailTarget ? volumeMeta?.[detailTarget.slug] : undefined;
  const detailDone =
    ready && detailTarget
      ? completedLessonSteps(detailTarget, progress).length
      : 0;

  return (
    <section
      className={`bs-hero${theme === "dark" ? " bs-theme-dark" : ""}${revisionShelf ? ` bs-revision bs-revision-${revisionShelf}` : ""}`}
      ref={heroRef}
      aria-label={notebooks ? "Lesson revision notebooks" : revisionShelf ? "Revision volumes" : "Mandario interactive 3D textbook shelf"}
      onPointerMove={(e) => {
        if (engineRef.current.lowEnd) return;
        engineRef.current.mx = e.clientX;
        engineRef.current.my = e.clientY;
        wakeRef.current();
      }}
    >
      <div className="bs-probe" ref={probeRef} aria-hidden="true" />

      {!revisionShelf && <div className="bs-top-meta">
        <span className="bs-lbl bs-box">{topBadge}</span>
        <div className="bs-brand-center">
          <span className="bs-brand-zh" lang="zh-CN">
            {brandZh}
          </span>
          <span className="bs-brand-en">MANDARIO TEXTBOOK SHELF</span>
        </div>
        <span className="bs-lbl bs-career">{computedLiveBadge}</span>
      </div>}

      {!singleVolume && <nav className="bs-tabs" aria-label={revisionShelf === "levels" ? "Revision levels" : "Course units"}>
        <span className="bs-tab-indicator" ref={tabIndicatorRef} aria-hidden="true" />
        {shelfTabs.map((tab, idx) => {
          if (revisionShelf && idx === 0) return null;
          const isActive =
            idx > 0 &&
            (shelfTabs.some((item) => item.id.startsWith("u"))
              ? activeLesson?.unitNumber === tab.unit
              : activeIndex === tab.lessonIndex);
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabButtonRefs.current[idx] = el;
              }}
              type="button"
              className={`bs-lbl bs-tab ${isActive ? "bs-tab-active" : ""}`}
              aria-pressed={revisionShelf ? isActive : undefined}
              onClick={() => jumpToTab(tab)}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>}

      <div
        className="bs-shelf"
        ref={shelfRef}
        onPointerDownCapture={() => {
          interactedWithShelf.current = true;
          setShowSwipeHint(false);
        }}
        onPointerDown={handleShelfPointerDown}
        onWheel={handleShelfWheel}
      >
        {showSwipeHint && (
          <div className="bs-swipe-hint" aria-hidden="true">
            <Hand className="bs-swipe-hand" size={23} />
            <span>Swipe left or right</span>
          </div>
        )}
        <div className="bs-stage" ref={stageRef} aria-hidden={revisionShelf ? true : undefined}>
          {virtualBooks.map(({ v, lesson }) => {
            const courseLesson = "steps" in lesson ? lesson : null;
            const doneCount = ready && courseLesson ? completedLessonSteps(courseLesson, progress).length : 0;
            const totalCount = courseLesson?.steps.length ?? 0;
            return (
              <div
                key={v}
                ref={(el) => {
                  tapeRefs.current[v] = el;
                }}
                className={`bs-tape bs-color-${lesson.color}`}
                onPointerEnter={() => {
                  if (engineRef.current.lowEnd) return;
                  engineRef.current.hover = v;
                  wakeRef.current();
                }}
                onPointerLeave={() => {
                  if (engineRef.current.hover === v) {
                    engineRef.current.hover = -1;
                    wakeRef.current();
                  }
                }}
                onClick={() => handleTapeClick(v)}
              >
                <div className="bs-face bs-sp">
                  <span className="bs-sp-num">
                    {lesson.number}
                  </span>
                  <span className="bs-sp-title" lang="zh-CN">
                    {lesson.chinese}
                  </span>
                  <span className="bs-sp-badge">
                    {volumeMeta?.[lesson.slug]?.spineTag ?? `U${lesson.unitNumber}`}
                  </span>
                  <div
                    className="bs-shade"
                    ref={(el) => {
                      spineShadeRefs.current[v] = el;
                    }}
                  />
                </div>

                <div className="bs-face bs-cv">
                  <div className="bs-cv-inner">
                    {lesson.slug === lastStudiedSlug && <span className="bs-last-studied">Last studied</span>}
                    <span className="bs-cv-kicker">
                      {notebooks ? `LESSON ${lesson.number}` : revisionShelf ? "LESSON REVISION" : volumeMeta ? `HSK · VOL ${lesson.number}` : `MANDARIO · VOL ${lesson.number}`}
                    </span>
                    <strong className="bs-cv-zh" lang="zh-CN">
                      {lesson.chinese}
                    </strong>
                    {lesson.pinyin && <span className="bs-cv-py">{lesson.pinyin}</span>}
                    <span className="bs-cv-en">{lesson.title}</span>
                    {!notebooks && <span className="bs-cv-stamp">
                      {volumeMeta?.[lesson.slug]?.badgeText ??
                        (ready ? `${doneCount}/${totalCount} STAMPS` : `${courseLesson?.minutes ?? 0} MIN`)}
                    </span>}
                  </div>
                  <div className="bs-cv-art" aria-hidden="true" />
                  <div
                    className="bs-shade"
                    ref={(el) => {
                      coverShadeRefs.current[v] = el;
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {revisionShelf && activeVolumeMeta?.href && (
          <Link
            href={activeVolumeMeta.href}
            className="bs-revision-open"
            prefetch={false}
            draggable={false}
            onClick={event => {
              if (event.detail > 0 && engineRef.current.suppressClick) {
                engineRef.current.suppressClick = false;
                event.preventDefault();
              }
            }}
          >
            <span className="bs-lbl bs-box bs-start-btn">
              <BookOpen size={16} aria-hidden="true" />
              {activeVolumeMeta.ctaLabel}
            </span>
          </Link>
        )}

        {!revisionShelf && <button
          ref={playRingRef}
          type="button"
          className="bs-play-ring"
          aria-label={`Open ${activeLesson?.title ?? "lesson"} preview`}
          onClick={openDetail}
        >
          <svg viewBox="0 0 12 14" fill="currentColor" aria-hidden="true">
            <path d="M1.5 1.2 11 7 1.5 12.8V1.2Z" />
          </svg>
        </button>}

        {!singleVolume && <>
        <button
          type="button"
          className="bs-arrow bs-arrow-left"
          aria-label={revisionShelf === "levels" ? "Previous level" : "Previous lesson"}
          onClick={() => {
            engineRef.current.T = Math.round(engineRef.current.T) - 1;
            wakeRef.current();
          }}
        >
          <svg viewBox="0 0 18 10" fill="none" stroke="currentColor" strokeWidth="1.3">
            <path d="M5 1 1 5l4 4M1 5h16" />
          </svg>
        </button>

        <button
          type="button"
          className="bs-arrow bs-arrow-right"
          aria-label={revisionShelf === "levels" ? "Next level" : "Next lesson"}
          onClick={() => {
            engineRef.current.T = Math.round(engineRef.current.T) + 1;
            wakeRef.current();
          }}
        >
          <svg viewBox="0 0 18 10" fill="none" stroke="currentColor" strokeWidth="1.3">
            <path d="m13 1 4 4-4 4M17 5H1" />
          </svg>
        </button>
        </>}
      </div>

      <div className="bs-caption" aria-live="polite">
        <div className="bs-mask bs-cap-title" ref={titleMaskRef} />
        <div className="bs-mask bs-lbl bs-cap-sub" ref={subMaskRef} />
        <div className="bs-mask bs-lbl bs-cap-meta" ref={metaMaskRef} />
      </div>

      {!revisionShelf && <div className="bs-quick-actions">
        <button type="button" className="bs-lbl bs-box bs-open-btn" onClick={openDetail}>
          {activeVolumeMeta?.previewLabel ?? "PREVIEW CHAPTER / 预览"}
        </button>
        {activeLesson &&
          (activeVolumeMeta ? (
            activeVolumeMeta.href && !activeVolumeMeta.isSoon ? (
              <Link
                href={activeVolumeMeta.href}
                className="bs-lbl bs-box bs-start-btn"
                prefetch={false}
              >
                {activeVolumeMeta.ctaLabel}
              </Link>
            ) : (
              <button
                type="button"
                disabled
                className="bs-lbl bs-box bs-start-btn"
              >
                {activeVolumeMeta.ctaLabel}
              </button>
            )
          ) : (
            <Link
              href={lessonHref(activeLesson)}
              className="bs-lbl bs-box bs-start-btn"
              prefetch={false}
            >
              {activeAction} LESSON {activeLesson.number} →
            </Link>
          ))}
      </div>}

      {/* Paper-sheet Detail Dialog */}
      {!revisionShelf && <dialog
        ref={detailRef}
        className="bs-detail"
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const controls = event.currentTarget.querySelectorAll<HTMLElement>(
            'button:not([disabled]), a[href]',
          );
          const first = controls[0];
          const last = controls[controls.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
          }
        }}
        onCancel={(event) => {
          event.preventDefault();
          closeDetail();
        }}
        aria-label={detailTarget ? `${detailTarget.title} overview` : "Lesson overview"}
      >
        <button
          type="button"
          className="bs-lbl bs-box bs-close-btn"
          onClick={closeDetail}
        >
          CLOSE / 关闭
        </button>

        <div className="bs-detail-logo">
          <span className="bs-brand-zh" lang="zh-CN">
            {brandZh}
          </span>
          <span className="bs-brand-en">MANDARIO</span>
        </div>

        {detailTarget && (
          <div className="bs-detail-grid">
            <div className="bs-detail-left">
              <div className="bs-detail-mask">
                <div
                  className="bs-lbl bs-detail-sub"
                  ref={(el) => {
                    detailLineRefs.current[0] = el;
                  }}
                >
                  {detailTarget.pinyin.toUpperCase()} / {detailTarget.chinese}
                </div>
              </div>

              <div className="bs-detail-mask">
                <h2
                  className="bs-detail-title"
                  ref={(el) => {
                    detailLineRefs.current[1] = el;
                  }}
                >
                  {detailTarget.title}
                </h2>
              </div>

              <div className="bs-detail-mask">
                <div
                  className="bs-lbl bs-detail-meta"
                  ref={(el) => {
                    detailLineRefs.current[2] = el;
                  }}
                >
                  {detailVolumeMeta?.captionMeta ??
                    `UNIT ${detailTarget.unitNumber} / LESSON ${detailTarget.number} / ${detailTarget.minutes} MIN / ${detailDone}/${detailTarget.steps.length} STAMPS`}
                </div>
              </div>

              <div className="bs-detail-mask">
                <p
                  className="bs-detail-synopsis"
                  ref={(el) => {
                    detailLineRefs.current[3] = el;
                  }}
                >
                  {detailTarget.subtitle}
                  {detailTarget.wordCount > 0
                    ? ` You’ll master ${detailTarget.wordCount} key words, ${detailTarget.steps.length} interactive activities, and ${detailTarget.questionCount} situational checks.`
                    : ""}
                </p>
              </div>

              <div className="bs-detail-mask">
                <ul
                  className="bs-detail-goals"
                  ref={(el) => {
                    detailLineRefs.current[4] = el as unknown as HTMLDivElement;
                  }}
                >
                  {detailTarget.goals.map((g) => (
                    <li key={g}>{g}</li>
                  ))}
                </ul>
              </div>

              <div className="bs-detail-mask">
                <div
                  ref={(el) => {
                    detailLineRefs.current[5] = el;
                  }}
                >
                  {detailVolumeMeta ? (
                    detailVolumeMeta.href && !detailVolumeMeta.isSoon ? (
                      <Link
                        href={detailVolumeMeta.href}
                        className="bs-lbl bs-detail-watch"
                        prefetch={false}
                      >
                        {detailVolumeMeta.ctaLabel}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="bs-lbl bs-detail-watch"
                      >
                        {detailVolumeMeta.ctaLabel}
                      </button>
                    )
                  ) : (
                    <Link
                      href={lessonHref(detailTarget)}
                      className="bs-lbl bs-detail-watch"
                      prefetch={false}
                    >
                      {detailDone > 0 && detailDone === detailTarget.steps.length
                        ? "REVIEW LESSON / 复习课文 →"
                        : detailDone > 0 ? "CONTINUE LESSON / 继续学习 →" : "OPEN LESSON / 开始学习 →"}
                    </Link>
                  )}
                </div>
              </div>
            </div>

            <div className="bs-detail-right">
              <svg
                className="bs-poster-svg"
                viewBox="0 0 474 900"
                aria-hidden="true"
              >
                <defs>
                  <filter
                    id="bs-ink-filter"
                    x="-40%"
                    y="-40%"
                    width="180%"
                    height="180%"
                  >
                    <feTurbulence
                      type="fractalNoise"
                      baseFrequency="0.011"
                      numOctaves="3"
                      seed="7"
                      result="noise"
                    />
                    <feDisplacementMap
                      in="SourceGraphic"
                      in2="noise"
                      scale="110"
                      xChannelSelector="R"
                      yChannelSelector="G"
                    />
                  </filter>
                  <mask
                    id="bs-ink-mask"
                    maskUnits="userSpaceOnUse"
                    x="-200"
                    y="-200"
                    width="874"
                    height="1300"
                  >
                    <g filter={lowEnd ? undefined : "url(#bs-ink-filter)"}>
                      {INK_BLOBS.map((b, i) => (
                        <circle
                          key={i}
                          ref={(el) => {
                            blobRefs.current[i] = el;
                          }}
                          cx={b.cx}
                          cy={b.cy}
                          r="0"
                          fill="#fff"
                        />
                      ))}
                    </g>
                  </mask>
                </defs>

                <g className="bs-poster-art" mask="url(#bs-ink-mask)">
                  <rect width="474" height="900" rx="8" fill="#EAE3DE" />
                  <rect
                    x="14"
                    y="14"
                    width="446"
                    height="872"
                    rx="4"
                    fill="none"
                    stroke="#175A67"
                    strokeWidth="2"
                  />
                  <image
                    href={COVER_ART_URL}
                    x="14"
                    y="520"
                    width="446"
                    height="366"
                    preserveAspectRatio="xMidYMax slice"
                  />
                  <text
                    x="237"
                    y="92"
                    textAnchor="middle"
                    fill="#175A67"
                    fontSize="16"
                    fontWeight="600"
                    letterSpacing="4"
                  >
                    MANDARIO · VOL {detailTarget.number}
                  </text>
                  <foreignObject x="40" y="155" width="394" height="340">
                    <div className="bs-poster-copy">
                      <strong lang="zh-CN">{detailTarget.chinese}</strong>
                      <span className="bs-poster-pinyin">{detailTarget.pinyin}</span>
                      <span className="bs-poster-english">{detailTarget.title}</span>
                    </div>
                  </foreignObject>
                </g>
              </svg>
            </div>
          </div>
        )}
      </dialog>}
    </section>
  );
}
