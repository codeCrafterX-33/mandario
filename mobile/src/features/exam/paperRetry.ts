import { randomUUID } from "expo-crypto";
import * as Files from "expo-file-system";
import type { paperSource } from "./timedPaper";

const maxBytes = 32 * 1024 * 1024;
const timeoutMs = 30_000;
const unavailable = () => new Error("Exam audio unavailable.");

// Retry only: some hosts answer AVPlayer's first two-byte probe with an
// unseekable 200 stream. Reuse that response as a private file, not a second
// download. A proper 206 probe is never an audio file; keep native streaming.
export async function preparePaperRetry(
  source: ReturnType<typeof paperSource>,
  signal: AbortSignal,
) {
  if (signal.aborted || !Files.cacheDirectory) throw unavailable();
  const uri = Files.cacheDirectory + "paper-" + randomUUID() + ".mp3";
  const discard = () => { void Files.deleteAsync(uri, { idempotent: true }).catch(() => {}); };
  let cancelled = false;
  let cancel!: () => void;
  const interrupted = new Promise<never>((_, reject) => {
    cancel = () => { cancelled = true; reject(unavailable()); };
  });
  const task = Files.createDownloadResumable(source.uri, uri, {
    headers: { ...source.headers, Range: "bytes=0-1", "Cache-Control": "no-cache" },
    sessionType: Files.FileSystemSessionType.FOREGROUND,
  }, ({ totalBytesExpectedToWrite, totalBytesWritten }) => {
    if (totalBytesExpectedToWrite > maxBytes || totalBytesWritten > maxBytes) cancel();
  });
  signal.addEventListener("abort", cancel);
  const timeout = setTimeout(cancel, timeoutMs);
  let keep = false;
  try {
    const transfer = task.downloadAsync().finally(() => {
      // Native completion may race cancellation and move a file after cleanup.
      if (cancelled) discard();
    });
    const result = await Promise.race([transfer, interrupted]);
    if (!result || signal.aborted) throw unavailable();
    const header = (name: string) => Object.entries(result.headers)
      .find(([key]) => key.toLowerCase() === name)?.[1];
    const type = result.mimeType || header("content-type");
    if (!/^audio\/mpeg(?:\s*;|$)/i.test(type ?? "") || ![200, 206].includes(result.status)) throw unavailable();
    const file = await Promise.race([Files.getInfoAsync(uri), interrupted]);
    if (!file.exists || file.isDirectory || !Number.isSafeInteger(file.size) || file.size > maxBytes || signal.aborted) throw unavailable();
    const length = header("content-length");
    if (length != null && Number(length) !== file.size) throw unavailable();
    const range = header("content-range");
    if (result.status === 206) {
      const total = Number(/^bytes 0-1\/(\d+)$/i.exec(range ?? "")?.[1]);
      if (file.size !== 2 || !Number.isSafeInteger(total) || total < 2) throw unavailable();
      return;
    }
    if (range != null || file.size < 1024) throw unavailable();
    keep = true;
    return { uri, discard };
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", cancel);
    // Also removes the JS progress subscription after a successful transfer.
    void task.cancelAsync().catch(() => {});
    if (!keep) discard();
  }
}
