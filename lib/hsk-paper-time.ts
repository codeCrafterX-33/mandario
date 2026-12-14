// Shared with Expo. Keep timing rules independent of database and exam content.
export type PaperTiming = {
  listeningSeconds: number;
  transferSeconds: number;
  readingSeconds: number;
  writingSeconds?: number;
};

export const ONE_HOUR_PAPER_SECONDS = 60 * 60;

export function paperDuration(config: PaperTiming) {
  return config.listeningSeconds + config.transferSeconds + config.readingSeconds + (config.writingSeconds ?? 0);
}

export function formatPaperTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  if (remainingSeconds === 0) return `${minutes} min`;
  if (minutes === 0) return `${remainingSeconds} sec`;
  return `${minutes} min ${remainingSeconds} sec`;
}
