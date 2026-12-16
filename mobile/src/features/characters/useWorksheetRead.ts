import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/api/client";
import { useMandarioAuth } from "@/auth/AuthProvider";

type WorksheetRead<T> =
  | { status: "idle" | "pending" }
  | { status: "ready"; value: T }
  | { status: "error"; message: string; code?: number };

const waitLimit = 20_000;

/** No query cache of worksheet images. Superseded requests cannot replace a
 * current result, even if fetch resolves after the abort signal. */
export function useWorksheetRead<T>(path: string | null, delay: number, fallback: string) {
  const { getToken } = useMandarioAuth();
  const currentToken = useRef(getToken);
  useEffect(() => { currentToken.current = getToken; }, [getToken]);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ path: string; attempt: number; state: WorksheetRead<T> }>();

  useEffect(() => {
    if (!path) return;
    const request = new AbortController();
    let deadline: ReturnType<typeof setTimeout>;
    function finish(state: WorksheetRead<T>) {
      if (!request.signal.aborted) setResult({ path: path!, attempt, state });
      clearTimeout(deadline);
    }
    const start = setTimeout(async () => {
      deadline = setTimeout(() => {
        finish({status:"error",message:"That took too long. Try again."});
        request.abort();
      }, waitLimit);
      try {
        const token = await currentToken.current();
        if (request.signal.aborted) return;
        const value = await apiFetch<T>(path, { token, signal: request.signal });
        finish({ status: "ready", value });
      } catch (error) {
        const code = error instanceof Error && "status" in error && typeof error.status === "number" ? error.status : undefined;
        const specific = code === 401 || code === 403 || code === 422 || code === 503;
        // Browser-like generic/network errors are not useful learner copy.
        const message = specific && error instanceof Error && !/^Request failed/.test(error.message)
          ? error.message : fallback;
        finish({ status: "error", message, code });
      }
    }, delay);
    return () => {
      clearTimeout(start);
      clearTimeout(deadline);
      request.abort();
    };
  }, [path, delay, attempt, fallback]);

  const matches = path && result && result.path === path && result.attempt === attempt;
  const state: WorksheetRead<T> = matches ? result.state : { status: path ? "pending" : "idle" };
  return { ...state, retry: () => setAttempt(previous => previous + 1) };
}
