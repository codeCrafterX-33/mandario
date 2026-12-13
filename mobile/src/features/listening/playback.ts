type Span = [start: number, end: number];

// Duplicated time (including replay after a stop) must not count twice.
function include(spans: Span[], start: number, end: number) {
  let first = 0;
  while (first < spans.length && spans[first][1] < start) first++;
  let next = first;
  while (next < spans.length && spans[next][0] <= end) {
    start = Math.min(start, spans[next][0]);
    end = Math.max(end, spans[next][1]);
    next++;
  }
  spans.splice(first, next - first, [start, end]);
  return spans.reduce((total, [from, to]) => total + (to - from), 0);
}

// Expo's position is not proof the intervening audio played. Match the web
// sampler (lib/listening-measurement.ts, listening/practice.tsx): track only
// contiguous playback with plausible wall time and separate normal-speed spans.
export function listeningMeter() {
  const played: Span[] = [];
  const normal: Span[] = [];
  let generation = 0;
  return {
    stop() { generation++; },
    start(rate: number) {
      const current = ++generation;
      let last: { position: number; wall: number } | undefined;
      return (position: number, duration: number) => {
        if (generation !== current) return;
        const wall = performance.now();
        if (!Number.isFinite(position) || !Number.isFinite(duration) || duration <= 0 || position < 0 || position > duration) {
          last = undefined;
          return;
        }
        const previous = last;
        last = { position, wall };
        if (!previous) return;
        const delta = position - previous.position;
        const elapsed = (wall - previous.wall) / 1000;
        if (delta <= 0 || elapsed <= 0 || elapsed >= 2 || delta > elapsed * rate + .3) return;
        const playedRatio = Math.min(1, include(played, previous.position, position) / duration);
        const normalRatio = rate === 1 ? Math.min(1, include(normal, previous.position, position) / duration) : 0;
        return { playedRatio, normalRatio };
      };
    },
  };
}
