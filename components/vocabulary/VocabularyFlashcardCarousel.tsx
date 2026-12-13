"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent, TouchEvent } from "react";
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
  id: number;
  input: "pointer" | "touch";
  startX: number;
  startY: number;
  direction: "horizontal" | "vertical" | null;
};

const CARD_OFFSETS = [-3, -2, -1, 0, 1, 2, 3];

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
  const focusTarget = useRef<string | null>(null);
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

  const moveSwipe = useCallback((clientX: number, clientY: number, width: number) => {
    const swipe = swipeRef.current;
    if (!swipe) return false;
    const dx = clientX - swipe.startX;
    const dy = clientY - swipe.startY;

    if (!swipe.direction && Math.max(Math.abs(dx), Math.abs(dy)) > 8) {
      swipe.direction = Math.abs(dx) > Math.abs(dy) ? "horizontal" : "vertical";
    }
    if (swipe.direction !== "horizontal") return false;

    suppressClickRef.current = true;
    const travel = Math.min(width * 0.5, 280);
    dragOffsetRef.current = Math.max(-0.9, Math.min(0.9, -dx / travel));
    motionRef.current.targetX = 0;
    motionRef.current.targetY = 0;
    wakeRef.current();
    return true;
  }, []);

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
    const narrowLayout = window.matchMedia("(max-width: 640px)");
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

      const narrow = narrowLayout.matches;
      const radius = Math.min(stage.clientWidth * (narrow ? 0.69 : 0.74), 520);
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
        // Recede neighboring cards on phones so their edges do not form a single band.
        const scale = narrow ? 0.82 + 0.18 * centerFactor : 1;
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
          "translateX(" +
          x.toFixed(2) +
          "px) translateZ(" +
          z.toFixed(2) +
          "px) rotateY(" +
          (-angle + tiltY).toFixed(2) +
          "deg) rotateX(" +
          tiltX.toFixed(2) +
          "deg) scale(" +
          scale.toFixed(3) +
          ")";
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
    const onTouchMove = (event: globalThis.TouchEvent) => {
      const swipe = swipeRef.current;
      if (swipe?.input !== "touch" || event.touches.length !== 1 || !event.cancelable) return;
      const touch = event.touches[0];
      if (touch.identifier === swipe.id && moveSwipe(touch.clientX, touch.clientY, stage.clientWidth)) {
        event.preventDefault();
      }
    };
    wakeRef.current = wake;
    stage.addEventListener("touchmove", onTouchMove, { passive: false });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", wake);
    reducedMotion.addEventListener("change", wake);
    wake();
    return () => {
      cancelAnimationFrame(frameId);
      wakeRef.current = () => {};
      stage.removeEventListener("touchmove", onTouchMove);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", wake);
      reducedMotion.removeEventListener("change", wake);
    };
  }, [activeIndex, collectionKey, items.length, moveSwipe]);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch" || !event.isPrimary || event.button !== 0) return;
    suppressClickRef.current = false;
    if (items.length < 2) return;
    swipeRef.current = {
      id: event.pointerId,
      input: "pointer",
      startX: event.clientX,
      startY: event.clientY,
      direction: null,
    };
  };

  const finishSwipe = (width: number, clientX: number, cancelled: boolean) => {
    const swipe = swipeRef.current;
    if (!swipe) return;

    swipeRef.current = null;
    dragOffsetRef.current = 0;
    const dx = clientX - swipe.startX;
    const threshold = Math.min(48, width * 0.12);
    if (!cancelled && swipe.direction === "horizontal" && Math.abs(dx) >= threshold) {
      const direction = dx < 0 ? 1 : -1;
      const next = (activeIndex + direction + items.length) % items.length;
      targetIndexRef.current = next;
      if (stageRef.current?.contains(document.activeElement)) focusTarget.current = items[next].id;
      onSelect(next);
    }
    wakeRef.current();
  };

  const finishPointerSwipe = (event: PointerEvent<HTMLDivElement>, cancelled = false) => {
    const swipe = swipeRef.current;
    if (swipe?.input === "pointer" && swipe.id === event.pointerId) {
      finishSwipe(event.currentTarget.clientWidth, event.clientX, cancelled);
    }
  };

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (event.touches.length !== 1) {
      if (swipeRef.current?.input === "touch") finishSwipe(0, 0, true);
      return;
    }
    suppressClickRef.current = false;
    if (items.length < 2) return;
    const touch = event.touches[0];
    swipeRef.current = { id: touch.identifier, input: "touch", startX: touch.clientX, startY: touch.clientY, direction: null };
  };

  const finishTouchSwipe = (event: TouchEvent<HTMLDivElement>, cancelled = false) => {
    const swipe = swipeRef.current;
    if (swipe?.input !== "touch") return;
    const touch = Array.from(event.changedTouches).find(touch => touch.identifier === swipe.id);
    if (touch) finishSwipe(event.currentTarget.clientWidth, touch.clientX, cancelled);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const swipe = swipeRef.current;
    if (swipe?.input === "pointer" && swipe.id === event.pointerId) {
      if (moveSwipe(event.clientX, event.clientY, event.currentTarget.clientWidth) && !event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.setPointerCapture(event.pointerId);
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

  useLayoutEffect(() => {
    const id = focusTarget.current;
    if (id === null) return;
    focusTarget.current = null;
    const card = cardRefs.current.get(id);
    if (!card || items[activeIndex]?.id !== id) return;
    // Fast key repeats can outrun the spring and reach a still-hidden card.
    if (card.style.visibility === "hidden") {
      progressRef.current = activeIndex;
      card.style.visibility = "visible";
    }
    card.focus({ preventScroll: true });
  }, [activeIndex, items]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || items.length < 2) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const direction = event.key === "ArrowLeft" ? -1 : 1;
    const next = (activeIndex + direction + items.length) % items.length;
    focusTarget.current = items[next].id;
    onSelect(next);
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
      onPointerUp={event => finishPointerSwipe(event)}
      onPointerCancel={event => finishPointerSwipe(event, true)}
      onLostPointerCapture={event => finishPointerSwipe(event, true)}
      onTouchStart={handleTouchStart}
      onTouchEnd={event => finishTouchSwipe(event)}
      onTouchCancel={event => finishTouchSwipe(event, true)}
      onPointerLeave={event => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) finishPointerSwipe(event, true);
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
          "--card-background": theme.bg,
          "--accent": theme.accent,
          "--hanzi-count": Math.max(3, Array.from(item.hanzi).length),
        } as CSSProperties;

        return (
          <button
            aria-label={
              item.hanzi +
              (showPinyin ? ", " + item.pinyin : "") +
              (showBack ? ", " + item.english + ", hide meaning" : selected ? ", reveal meaning" : ", select flashcard")
            }
            aria-current={selected ? "true" : undefined}
            aria-pressed={showBack}
            tabIndex={selected ? 0 : -1}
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
            <div className="vocab-carousel-rotor">
              <div aria-hidden={showBack} className="vocab-carousel-face vocab-carousel-front">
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

              <div aria-hidden={!showBack} inert={!showBack} className="vocab-carousel-face vocab-carousel-back">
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
