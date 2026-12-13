export type Point = [number, number];

/**
 * React Native port of Hanzi Writer 3.7.3's strokeMatches (no DOM or WebView).
 * See HANZI-WRITER-LICENSE.txt. Coordinates are the published 1024-unit medians.
 * Compare at the same thresholds as the web quiz, including stroke order.
 */
type StrokeOptions = { trace?: boolean; index?: number; medians?: Point[][] };
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const length = (path: Point[]) => path.slice(1).reduce((sum, p, i) => sum + distance(p, path[i]), 0);
const interpolate = (a: Point, b: Point, t: number): Point =>
  [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const dedupe = (path: Point[]) => path.filter((p, i) => !i || p[0] !== path[i-1][0] || p[1] !== path[i-1][1]);

function normalize(path: Point[]) {
  // Thirty points equally spaced by arc length; translate to centroid and
  // scale by RMS endpoint radius before subdividing to 0.05-unit segments.
  const samples = [path[0]];
  const step = length(path) / 29;
  let edge = 1, travelled = 0;
  for (let i = 1; i < 29; i++) {
    let segment = distance(path[edge-1], path[edge]);
    while (travelled + segment < i * step && edge < path.length-1) {
      travelled += segment;
      edge++;
      segment = distance(path[edge-1], path[edge]);
    }
    samples.push(interpolate(path[edge-1], path[edge], (step * i - travelled) / segment));
  }
  samples.push(path[path.length-1]);
  const center: Point = [samples.reduce((s,p) => s+p[0],0)/30, samples.reduce((s,p) => s+p[1],0)/30];
  const radius = Math.sqrt((distance(samples[0], center)**2 + distance(samples[29], center)**2)/2);
  if (!(radius > 0)) return [];
  const scaled = samples.map(([x, y]): Point => [(x-center[0])/radius, (y-center[1])/radius]);
  const curve = [scaled[0]];
  for (let i = 1; i < scaled.length; i++) {
    const count = Math.max(1, Math.ceil(distance(scaled[i-1], scaled[i])/0.05));
    // Nearly closed scribbles can have a tiny endpoint radius.
    if (curve.length + count > 4096) return [];
    for (let j = 1; j <= count; j++) curve.push(interpolate(scaled[i-1], scaled[i], j/count));
  }
  return curve;
}

// Decision form of discrete Fréchet distance. Each cell is reachable iff the
// current points are close enough and a monotone path reaches a neighbour.
function shapeMatches(drawn: Point[], target: Point[], limit: number) {
  const a = normalize(drawn), b = normalize(target);
  if (!a.length || !b.length) return false;
  return [0, Math.PI/16, Math.PI/32, -Math.PI/32, -Math.PI/16].some(angle => {
    const c = Math.cos(angle), s = Math.sin(angle);
    const rotated = b.map(([x,y]): Point => [x*c - y*s, x*s + y*c]);
    const row = new Uint8Array(b.length);
    for (let i = 0; i < a.length; i++) {
      let diagonal = Number(i === 0), reachable = 0;
      for (let j = 0; j < b.length; j++) {
        const above = row[j];
        row[j] = (diagonal || above || row[j-1]) &&
          (a[i][0]-rotated[j][0])**2 + (a[i][1]-rotated[j][1])**2 <= limit**2 ? 1 : 0;
        reachable |= row[j];
        diagonal = above;
      }
      if (!reachable) return false;
    }
    return !!row[b.length-1];
  });
}

function directions(path: Point[]): Point[] {
  return path.slice(1).map((p, i) => {
    const d = distance(p, path[i]);
    return [(p[0]-path[i][0])/d, (p[1]-path[i][1])/d];
  });
}

export function gradeStroke(input: Point[], median: Point[], options: StrokeOptions = {}) {
  const drawn = dedupe(input);
  const index = options.index ?? 0;
  const mismatch = { matched: false, backwards: false };
  if (drawn.length < 2 || median.length < 2) return mismatch;
  const drawnLength = length(drawn);

  function score(path: Point[], expected: Point[], position: number, leniency = 1) {
    const target = dedupe(expected);
    if (target.length < 2 ||
        distance(path[0], target[0]) > 250 * leniency ||
        distance(path[path.length-1], target[target.length-1]) > 250 * leniency ||
        (drawnLength + 25) * leniency < (length(target) + 25) * 0.35) return Infinity;
    let sum = 0;
    for (const p of path) sum += Math.min(...target.map(t => distance(p, t)));
    const avg = sum / path.length;
    if (avg > (options.trace || position > 0 ? 175 : 350) * leniency) return Infinity;
    const vectors = directions(target);
    const similarity = directions(path).reduce((s, [x,y]) =>
      s + Math.max(...vectors.map(([u,v]) => x*u + y*v)), 0);
    if (similarity <= 0 || !shapeMatches(path, target, 0.4 * leniency)) return Infinity;
    return avg;
  }

  const avg = score(drawn, median, index);
  if (!Number.isFinite(avg)) return { matched: false, backwards: Number.isFinite(score([...drawn].reverse(), median, index)) };
  // Reject a stroke in the wrong order when it is a much better match for a later one.
  let closest = avg;
  const all = options.medians ?? [];
  for (let i = index + 1; closest && i < all.length; i++) closest = Math.min(closest, score(drawn, all[i], i));
  const matched = closest === avg || Number.isFinite(score(drawn, median, index, 0.6 * (closest + avg)/(2*avg)));
  return { matched, backwards: false };
}

export function matchStroke(drawn: Point[], median: Point[], options?: StrokeOptions) {
  return gradeStroke(drawn, median, options).matched;
}

export function strokeMotion(points: Point[]) {
  const distances = [0];
  for (let i = 1; i < points.length; i++) {
    distances.push(
      distances[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]),
    );
  }
  const length = distances[distances.length - 1];
  const [x, y] = points[0];
  const first = distances.findIndex((d) => d > 0);
  const next = points[first] ?? points[0];
  const scale = 100 / (distances[first] || 1);
  // Extend by one brush radius so the rounded cap enters at the start.
  const start: Point = [x + (x - next[0]) * scale, y + (y - next[1]) * scale];
  const path = "M" + start.join(" ") + " L" + points[0].join(" ");
  return { path, start, length, distances, duration: (length + 600) / 2.7 };
}
