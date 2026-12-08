"use client";

import { useEffect, useMemo, useRef } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";
import type { VocabEntry } from "./VocabularyStudio";
import { themeForLevel } from "./vocabulary-theme";

type VocabularyFlashcardCarouselProps = {
  items: VocabEntry[];
  activeIndex: number;
  isFlipped: boolean;
  showPinyin: boolean;
  onSelect: (index: number) => void;
  onFlip: () => void;
};

type CarouselMotion = {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
};

type Swipe = {
  pointerId: number;
  startX: number;
  startY: number;
  direction: "horizontal" | "vertical" | null;
};

const CARD_OFFSETS = [-3, -2, -1, 0, 1, 2, 3];
const THICKNESS_LAYERS = [-2, -1, 0, 1, 2];

function wrappedOffset(offset: number, count: number) {
  if (count < 1) return 0;
  return ((offset + count / 2) % count + count) % count - count / 2;
}

export function VocabularyFlashcardCarousel({
  activeIndex,
  isFlipped,
  items,
  onFlip,
  onSelect,
  showPinyin,
}: VocabularyFlashcardCarouselProps) {
  const wakeRef = useRef<() => void>(() => {});
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef(new Map<string, HTMLButtonElement>());
  const progressRef = useRef(activeIndex);
  const targetIndexRef = useRef(activeIndex);
  const swipeRef = useRef<Swipe | null>(null);
  const dragOffsetRef = useRef(0);
  const suppressClickRef = useRef(false);
  const previousIndexRef = useRef(activeIndex);
  const previousCollectionRef = useRef("");
  const motionRef = useRef<CarouselMotion>({ x: 0, y: 0, targetX: 0, targetY: 0 });

  const collectionKey = (items[0]?.id ?? "") + ":" + (items.at(-1)?.id ?? "") + ":" + items.length;
  const visibleItems = useMemo(() => {
    const unique = new Map<number, VocabEntry>();
    for (const offset of CARD_OFFSETS) {
      const index = (activeIndex + offset + items.length) % items.length;
      if (items[index]) unique.set(index, items[index]);
    }
    return [...unique.entries()].map(([index, item]) => ({ index, item }));
  }, [activeIndex, items]);

  useEffect(() => {
    if (items.length === 0) return;

    const collectionChanged = previousCollectionRef.current !== collectionKey;
    const moveDistance = wrappedOffset(activeIndex - previousIndexRef.current, items.length);
    if (collectionChanged) {
      swipeRef.current = null;
      dragOffsetRef.current = 0;
    }
    if (collectionChanged || Math.abs(moveDistance) > 1) {
      progressRef.current = activeIndex;
    }
    targetIndexRef.current = activeIndex;
    previousIndexRef.current = activeIndex;
    previousCollectionRef.current = collectionKey;

    const stage = stageRef.current;
    if (!stage) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lastFrame = 0;
    const draw = (elapsed: number) => {
      const count = items.length;
      if (count === 0) return;

      const motion = motionRef.current;
      const target = targetIndexRef.current + dragOffsetRef.current;
      const targetDistance = wrappedOffset(target - progressRef.current, count);
      if (reducedMotion.matches) {
        progressRef.current = targetIndexRef.current;
        motion.x = 0;
        motion.y = 0;
      } else {
        // Match the bookshelf's quick drag response and eased release.
        const spring = swipeRef.current?.direction === "horizontal" ? 18 : 5.2;
        progressRef.current += targetDistance * (1 - Math.exp(-spring * elapsed));
        if (Math.abs(targetDistance) < 0.001) progressRef.current = target;
        motion.x += (motion.targetX - motion.x) * 0.08;
        motion.y += (motion.targetY - motion.y) * 0.08;
      }

      const radius = Math.min(stage.clientWidth * 0.74, 520);
      for (const card of cardRefs.current.values()) {
        const index = Number(card.dataset.vocabIndex);
        const offset = wrappedOffset(index - progressRef.current, count);
        const distance = Math.abs(offset);
        if (distance > 2.85) {
          card.style.visibility = "hidden";
          card.style.pointerEvents = "none";
          continue;
        }

        const angle = offset * 42;
        const radians = (angle * Math.PI) / 180;
        const x = Math.sin(radians) * radius;
        const z = Math.cos(radians) * radius - radius;
        const centerFactor = Math.max(0, 1 - distance);
        const tiltX = -motion.y * 9 * centerFactor;
        const tiltY = motion.x * 12 * centerFactor;
        const opacity = Math.min(1, Math.max(0, (2.85 - distance) * 2));

        card.style.visibility = "visible";
        card.style.pointerEvents = distance < 2.55 ? "auto" : "none";
        card.style.opacity = String(opacity);
        card.style.zIndex = String(100 - Math.round(distance * 10));
        card.style.setProperty("--mx", String(((motion.x + 1) / 2) * 100) + "%");
        card.style.setProperty("--my", String(((motion.y + 1) / 2) * 100) + "%");
        card.style.transform =
          "translate(-50%, -50%) translateX(" +
          x.toFixed(2) +
          "px) translateZ(" +
          z.toFixed(2) +
          "px) rotateY(" +
          (-angle + tiltY).toFixed(2) +
          "deg) rotateX(" +
          tiltX.toFixed(2) +
          "deg)";
      }
    };

    let frameId = 0;
    const tick = (timestamp: number) => {
      frameId = 0;
      if (document.hidden) return;
      const elapsed = lastFrame ? Math.min(0.05, (timestamp - lastFrame) / 1000) : 1 / 60;
      lastFrame = timestamp;
      draw(elapsed);
      const motion = motionRef.current;
      const moving = !reducedMotion.matches && (
        Math.abs(wrappedOffset(targetIndexRef.current + dragOffsetRef.current - progressRef.current, items.length)) >= 0.001 ||
        Math.abs(motion.targetX - motion.x) >= 0.001 || Math.abs(motion.targetY - motion.y) >= 0.001
      );
      if (moving) frameId = requestAnimationFrame(tick);
      else lastFrame = 0;
    };
    const wake = () => {
      if (!document.hidden && !frameId) frameId = requestAnimationFrame(tick);
    };
    const onVisibility = () => {
      if (document.hidden) { cancelAnimationFrame(frameId); frameId = 0; }
      else wake();
    };
    wakeRef.current = wake;
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", wake);
    reducedMotion.addEventListener("change", wake);
    wake();
    return () => {
      cancelAnimationFrame(frameId);
      wakeRef.current = () => {};
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", wake);
      reducedMotion.removeEventListener("change", wake);
    };
  }, [activeIndex, collectionKey, items.length]);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClickRef.current = false;
    if (items.length < 2) return;
    swipeRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      direction: null,
    };
  };

  const finishSwipe = (event: PointerEvent<HTMLDivElement>, cancelled = false) => {
    const swipe = swipeRef.current;
    if (!swipe || swipe.pointerId !== event.pointerId) return;

    swipeRef.current = null;
    dragOffsetRef.current = 0;
    const dx = event.clientX - swipe.startX;
    const threshold = Math.min(60, event.currentTarget.clientWidth * 0.15);
    if (!cancelled && swipe.direction === "horizontal" && Math.abs(dx) >= threshold) {
      const direction = dx < 0 ? 1 : -1;
      const next = (activeIndex + direction + items.length) % items.length;
      targetIndexRef.current = next;
      onSelect(next);
    }
    wakeRef.current();
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const swipe = swipeRef.current;
    if (swipe?.pointerId === event.pointerId) {
      const dx = event.clientX - swipe.startX;
      const dy = event.clientY - swipe.startY;
      if (!swipe.direction && Math.max(Math.abs(dx), Math.abs(dy)) > 8) {
        swipe.direction = Math.abs(dx) > Math.abs(dy) ? "horizontal" : "vertical";
        if (swipe.direction === "horizontal") {
          suppressClickRef.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
        }
      }
      if (swipe.direction === "horizontal") {
        const travel = Math.min(event.currentTarget.clientWidth * 0.5, 280);
        dragOffsetRef.current = Math.max(-0.9, Math.min(0.9, -dx / travel));
        motionRef.current.targetX = 0;
        motionRef.current.targetY = 0;
        wakeRef.current();
      }
      return;
    }

    if (event.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    motionRef.current.targetX = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2));
    motionRef.current.targetY = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2));
    wakeRef.current();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      onSelect((activeIndex - 1 + items.length) % items.length);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      onSelect((activeIndex + 1) % items.length);
    }
  };

  return (
    <div
      aria-label="Vocabulary flashcards"
      className="vocab-carousel-stage"
      onClickCapture={event => {
        if (event.detail > 0 && suppressClickRef.current) {
          event.stopPropagation();
          suppressClickRef.current = false;
        }
      }}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerUp={event => finishSwipe(event)}
      onPointerCancel={event => finishSwipe(event, true)}
      onLostPointerCapture={event => finishSwipe(event, true)}
      onPointerLeave={event => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) finishSwipe(event, true);
        motionRef.current.targetX = 0;
        motionRef.current.targetY = 0;
        wakeRef.current();
      }}
      onPointerMove={handlePointerMove}
      ref={stageRef}
      role="region"
    >
      {visibleItems.map(({ index, item }) => {
        const theme = themeForLevel(item.hskLevel);
        const selected = index === activeIndex;
        const showBack = selected && isFlipped;
        const cardStyle = {
          backgroundImage: theme.bg,
          "--accent": theme.accent,
        } as CSSProperties;

        return (
          <button
            aria-label={
              item.hanzi +
              (showPinyin ? ", " + item.pinyin : "") +
              (showBack ? ", " + item.english : ", select flashcard")
            }
            aria-current={selected ? "true" : undefined}
            aria-pressed={showBack}
            className={"vocab-carousel-card" + (showBack ? " is-flipped" : "")}
            data-vocab-index={index}
            key={item.id}
            onClick={() => (selected ? onFlip() : onSelect(index))}
            ref={(node) => {
              if (node) cardRefs.current.set(item.id, node);
              else cardRefs.current.delete(item.id);
            }}
            style={cardStyle}
            type="button"
          >
            <div aria-hidden="true" className="vocab-carousel-thickness">
              {THICKNESS_LAYERS.map((layer) => (
                <span
                  className="vocab-carousel-thickness-layer"
                  key={layer}
                  style={{ transform: "translateZ(" + layer + "px)" }}
                />
              ))}
            </div>
            <div className="vocab-carousel-rotor">
              <div className="vocab-carousel-face vocab-carousel-front">
                <span aria-hidden="true" className="vocab-carousel-sheen" />
                <div className="vocab-carousel-labels">
                  <span>MANDARIO · HSK {item.hskLevel}</span>
                  <span>{item.partOfSpeech ?? "VOCABULARY"}</span>
                </div>
                <div className="vocab-carousel-word">
                  <span className="vocab-carousel-hanzi">{item.hanzi}</span>
                  {showPinyin ? <span className="vocab-carousel-pinyin">{item.pinyin}</span> : null}
                </div>
                <div className="vocab-carousel-prompt">
                  <span>RECALL THE MEANING</span>
                  <span>{selected ? "Activate to reveal" : "Choose this card"}</span>
                </div>
              </div>

              <div className="vocab-carousel-face vocab-carousel-back">
                <span aria-hidden="true" className="vocab-carousel-sheen" />
                <div className="vocab-carousel-labels">
                  <span>MEANING</span>
                  <span>HSK {item.hskLevel}</span>
                </div>
                <div className="vocab-carousel-definition">
                  <p className="vocab-carousel-english">{item.english}</p>
                  {item.exampleHanzi ? (
                    <div className="vocab-carousel-example">
                      <p className="vocab-carousel-example-hanzi">{item.exampleHanzi}</p>
                      {showPinyin && item.examplePinyin ? (
                        <p className="vocab-carousel-example-pinyin">{item.examplePinyin}</p>
                      ) : null}
                      {item.exampleEnglish ? (
                        <p className="vocab-carousel-example-english">{item.exampleEnglish}</p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
                <div className="vocab-carousel-prompt">
                  <span>{item.hanzi}</span>
                  <span>Activate to return</span>
                </div>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
