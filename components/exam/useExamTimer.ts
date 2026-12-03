"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getRemainingSecondsFromDeadline, getServerNowMs } from "@/lib/exam-timer";

export function useExamTimer({ deadlineMs, serverTimeMs, onTick }: {
  deadlineMs: number;
  serverTimeMs?: number;
  onTick: (remainingMs: number, remainingSeconds: number) => void;
}) {
  const [clockOffsetMs] = useState(() => serverTimeMs !== undefined ? serverTimeMs - Date.now() : 0);
  const getNowMs = useCallback(() => getServerNowMs(clockOffsetMs), [clockOffsetMs]);
  const [remainingSeconds, setRemainingSeconds] = useState(() =>
    getRemainingSecondsFromDeadline(deadlineMs, serverTimeMs),
  );
  const onTickRef = useRef(onTick);
  useEffect(() => { onTickRef.current = onTick; });

  useEffect(() => {
    const checkDeadline = () => {
      const nowMs = getNowMs();
      const nextRemaining = getRemainingSecondsFromDeadline(deadlineMs, nowMs);
      setRemainingSeconds(nextRemaining);
      onTickRef.current(deadlineMs - nowMs, nextRemaining);
      return nextRemaining <= 0;
    };
    if (checkDeadline()) return;
    const interval = window.setInterval(() => {
      if (checkDeadline()) window.clearInterval(interval);
    }, 1000);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") checkDeadline();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [deadlineMs, getNowMs]);

  return { remainingSeconds, setRemainingSeconds, getNowMs, clockOffsetMs };
}
