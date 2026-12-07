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
    if (collectionChanged || Math.abs(moveDistance) > 1) {
      progressRef.current = activeIndex;
    }
    targetIndexRef.current = activeIndex;
    previousIndexRef.current = activeIndex;
    previousCollectionRef.current = collectionKey;

    const stage = stageRef.current;
    if (!stage) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const draw = () => {
      const count = items.length;
      if (count === 0) return;

      const motion = motionRef.current;
      const targetDistance = wrappedOffset(targetIndexRef.current - progressRef.current, count);
      if (reducedMotion.matches) {
        progressRef.current = targetIndexRef.current;
        motion.x = 0;
        motion.y = 0;
      } else {
        progressRef.current += targetDistance * 0.12;
        if (Math.abs(targetDistance) < 0.001) progressRef.current = targetIndexRef.current;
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
    const tick = () => {
      frameId = 0;
      if (document.hidden) return;
      draw();
      const motion = motionRef.current;
      const moving = !reducedMotion.matches && (
        Math.abs(wrappedOffset(targetIndexRef.current - progressRef.current, items.length)) >= 0.001 ||
        Math.abs(motion.targetX - motion.x) >= 0.001 || Math.abs(motion.targetY - motion.y) >= 0.001
      );
      if (moving) frameId = requestAnimationFrame(tick);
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

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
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
      onKeyDown={handleKeyDown}
      onPointerLeave={() => {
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
