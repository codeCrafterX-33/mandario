"use client";

import { useEffect, useRef, useState } from "react";

import { LessonCharacter } from "@/lib/chinese-course";

import { Voice, TonePinyin, RubyText } from "./shared";

type HanziWriterInstance = {
  animateCharacter: (opts?: { onComplete?: () => void }) => void;
  quiz: (opts?: {
    onCorrectStroke?: (data: { strokeNum: number; strokesRemaining: number }) => void;
    onMistake?: (data: { totalMistakes: number }) => void;
    onComplete?: (summary: { totalMistakes: number }) => void;
  }) => void;
  cancelQuiz: () => void;
};

export function CharacterLab({ characters }: { characters: LessonCharacter[] }) {
  const [selected, setSelected] = useState(0);
  const [mode, setMode] = useState<"quiz" | "animate" | "trace">("quiz");
  const [writerError, setWriterError] = useState(false);
  const [quizStatus, setQuizStatus] = useState<{
    done: boolean;
    strokesRemaining: number | null;
    mistakes: number;
  }>({ done: false, strokesRemaining: null, mistakes: 0 });

  // Offline SVG fallback state
  const [strokes, setStrokes] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const writerHostRef = useRef<HTMLDivElement | null>(null);
  const writerRef = useRef<HanziWriterInstance | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  const character = characters[selected] ?? characters[0];

  // Mount / update hanzi-writer for Quiz & Animate modes
  useEffect(() => {
    if (!character || mode === "trace") return;
    const host = writerHostRef.current;
    if (!host) return;

    let cancelled = false;
    host.innerHTML = "";
    writerRef.current = null;
    setWriterError(false);
    setQuizStatus({ done: false, strokesRemaining: null, mistakes: 0 });

    void import("hanzi-writer")
      .then((mod) => {
        if (cancelled || !writerHostRef.current) return;
        const HanziWriter = mod.default;
        const instance = HanziWriter.create(writerHostRef.current, character.hanzi, {
          width: 220,
          height: 220,
          padding: 16,
          showOutline: true,
          showCharacter: mode === "animate",
          strokeColor: "#175a67",
          radicalColor: "#bd4938",
          outlineColor: "#d8cec0",
          drawingColor: "#bd4938",
          drawingWidth: 16,
          showHintAfterMisses: 2,
          highlightOnComplete: true,
          onLoadCharDataError: () => {
            if (!cancelled) setWriterError(true);
          },
        }) as unknown as HanziWriterInstance;

        writerRef.current = instance;

        if (mode === "quiz") {
          instance.quiz({
            onCorrectStroke: (data) => {
              if (!cancelled) {
                setQuizStatus((prev) => ({
                  ...prev,
                  strokesRemaining: data.strokesRemaining,
                }));
              }
            },
            onMistake: (data) => {
              if (!cancelled) {
                setQuizStatus((prev) => ({
                  ...prev,
                  mistakes: data.totalMistakes,
                }));
              }
            },
            onComplete: (summary) => {
              if (!cancelled) {
                setQuizStatus({
                  done: true,
                  strokesRemaining: 0,
                  mistakes: summary.totalMistakes,
                });
              }
            },
          });
        } else if (mode === "animate") {
          instance.animateCharacter();
        }
      })
      .catch(() => {
        if (!cancelled) setWriterError(true);
      });

    return () => {
      cancelled = true;
      writerRef.current?.cancelQuiz?.();
      writerRef.current = null;
    };
  }, [character, mode]);

  // Fallback SVG autoplay if hanzi-writer couldn't fetch stroke data
  useEffect(() => {
    if (!isAutoPlaying || !character) return;
    const total = character.paths.length;
    const timer = window.setInterval(() => {
      setStrokes((prev) => {
        if (prev >= total) {
          setIsAutoPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 650);
    return () => window.clearInterval(timer);
  }, [isAutoPlaying, character]);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  };

  useEffect(() => {
    clearCanvas();
  }, [selected, mode]);

  if (!character) return null;

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getPoint(e);
    ctx.strokeStyle = "#bd4938";
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    isDrawingRef.current = true;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getPoint(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
  };

  const restartQuiz = () => {
    setQuizStatus({ done: false, strokesRemaining: null, mistakes: 0 });
    writerRef.current?.quiz({
      onCorrectStroke: (data) =>
        setQuizStatus((prev) => ({
          ...prev,
          strokesRemaining: data.strokesRemaining,
        })),
      onMistake: (data) =>
        setQuizStatus((prev) => ({
          ...prev,
          mistakes: data.totalMistakes,
        })),
      onComplete: (summary) =>
        setQuizStatus({
          done: true,
          strokesRemaining: 0,
          mistakes: summary.totalMistakes,
        }),
    });
  };

  return (
    <>
      <div className="learn-controls">
        {characters.map((item, idx) => (
          <button
            key={item.hanzi}
            type="button"
            aria-pressed={idx === selected}
            onClick={() => {
              setIsAutoPlaying(false);
              setSelected(idx);
              setStrokes(0);
            }}
          >
            {item.hanzi}
          </button>
        ))}

        <div className="learn-mode-tabs" role="group" aria-label="Character practice mode">
          <button
            type="button"
            aria-pressed={mode === "quiz"}
            onClick={() => setMode("quiz")}
          >
            Graded quiz
          </button>
          <button
            type="button"
            aria-pressed={mode === "animate"}
            onClick={() => setMode("animate")}
          >
            Animate
          </button>
          <button
            type="button"
            aria-pressed={mode === "trace"}
            onClick={() => {
              setIsAutoPlaying(false);
              setMode("trace");
            }}
          >
            Free trace
          </button>
        </div>
      </div>

      <div className="learn-character">
        <div className="learn-trace-wrap">
          <svg
            className="learn-rice-grid"
            viewBox="0 0 200 200"
            aria-hidden="true"
          >
            <path
              d="M0 100H200 M100 0V200 M0 0L200 200 M200 0L0 200"
              stroke="#d8cec0"
              strokeDasharray="5 5"
              fill="none"
            />
            {(mode === "trace" || writerError) &&
              (mode === "trace"
                ? character.paths.map((path, idx) => (
                    <path
                      key={`guide-${selected}-${idx}`}
                      d={path}
                      stroke="#bd4938"
                      strokeOpacity="0.22"
                      strokeWidth="12"
                      strokeLinecap="round"
                      fill="none"
                    />
                  ))
                : character.paths.slice(0, strokes).map((path, idx) => (
                    <path
                      className="learn-stroke"
                      key={`${selected}-${idx}`}
                      d={path}
                      stroke="#bd4938"
                      strokeWidth="12"
                      strokeLinecap="round"
                      fill="none"
                    />
                  )))}
          </svg>

          {mode !== "trace" && !writerError && (
            <div
              ref={writerHostRef}
              className="learn-hanzi-writer-host"
              aria-label={`Interactive stroke-order pad for ${character.hanzi}`}
            />
          )}

          {mode === "trace" && (
            <canvas
              ref={canvasRef}
              width={200}
              height={200}
              className="learn-trace-canvas"
              aria-label={`Freehand tracing pad for ${character.hanzi}`}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            />
          )}
        </div>

        <div>
          <span className="learn-focus-pill">
            <RubyText text={character.focus} />
          </span>
          <h3>
            {character.hanzi} · <TonePinyin text={character.pinyin} /> — {character.meaning}
          </h3>
          <p>
            <RubyText text={character.strokeNote} />
          </p>

          {mode === "quiz" && !writerError && (
            <>
              <p className="learn-quiz-meter" role="status">
                {quizStatus.done
                  ? `✦ Character mastered! (${quizStatus.mistakes} ${
                      quizStatus.mistakes === 1 ? "mistake" : "mistakes"
                    })`
                  : quizStatus.strokesRemaining !== null
                    ? `Keep going — ${quizStatus.strokesRemaining} stroke${
                        quizStatus.strokesRemaining === 1 ? "" : "s"
                      } left · Mistakes: ${quizStatus.mistakes}`
                    : "Draw each stroke in the correct order & direction inside the grid (hint flashes after 2 misses)."}
              </p>
              <div className="learn-char-actions">
                <button type="button" className="learn-action" onClick={restartQuiz}>
                  Restart quiz
                </button>
                <button
                  type="button"
                  className="learn-secondary-btn"
                  onClick={() => setMode("animate")}
                >
                  Watch stroke order
                </button>
              </div>
            </>
          )}

          {mode === "animate" && !writerError && (
            <div className="learn-char-actions">
              <button
                type="button"
                className="learn-action"
                onClick={() => writerRef.current?.animateCharacter()}
              >
                Replay stroke animation
              </button>
              <button
                type="button"
                className="learn-secondary-btn"
                onClick={() => setMode("quiz")}
              >
                Try graded quiz →
              </button>
            </div>
          )}

          {writerError && mode !== "trace" && (
            <div className="learn-char-actions">
              <button
                type="button"
                className="learn-action"
                onClick={() => {
                  setIsAutoPlaying(false);
                  setStrokes((prev) =>
                    prev === character.paths.length ? 0 : prev + 1,
                  );
                }}
              >
                {strokes === character.paths.length
                  ? "Replay from stroke 1"
                  : `Draw stroke ${strokes + 1}`}
              </button>
              <button
                type="button"
                className="learn-secondary-btn"
                onClick={() => {
                  setStrokes(0);
                  setIsAutoPlaying(true);
                }}
              >
                Play all
              </button>
            </div>
          )}

          {mode === "trace" && (
            <div className="learn-char-actions">
              <button type="button" className="learn-action" onClick={clearCanvas}>
                Clear pad
              </button>
            </div>
          )}

          <Voice text={character.hanzi} label={`Hear ${character.hanzi}`} />
        </div>
      </div>
    </>
  );
}

