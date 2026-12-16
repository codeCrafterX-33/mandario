/** A read-only study layer. Both writers use this 280-unit grid and the same
 * 21-unit inset. The stroke source's y axis runs upwards from -124 to 900. */
const SCALE = (280 - 2 * 21) / 1024;
export const XRAY_TRANSFORM = "translate(21 21) scale(" + SCALE + " " + -SCALE + ") translate(0 -900)";

type Point = { x: number; y: number };
type Median = readonly (readonly number[])[];
type StrokeSource = {
  strokes: readonly string[];
  medians: readonly Median[];
  radStrokes?: readonly number[];
};

function location({ x, y }: Point) {
  const column = x < 280 / 3 ? "left" : x > 560 / 3 ? "right" : "center";
  if (y < 280 / 3) return "top " + column;
  if (y > 560 / 3) return "bottom " + column;
  return column === "center" ? column : "middle " + column;
}

function bearing(dx: number, dy: number) {
  const sector = Math.round(Math.atan2(dy, dx) * 4 / Math.PI);
  return ["right", "down and right", "down", "down and left", "left", "up and left", "up", "up and right"][(sector + 8) % 8];
}

function coords({ x, y }: Point) {
  return Math.round(100 * x) / 100 + " " + Math.round(100 * y) / 100;
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const inside = (n: number) => Math.min(267, Math.max(13, n));

export function strokeGuide(median: Median) {
  if (!Array.isArray(median) || median.length < 2 ||
    median.some(p => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite))) return null;

  const points = median.map(([x, y]) => ({ x: 21 + x * SCALE, y: 21 + (900 - y) * SCALE }));
  const start = points[0], end = points[points.length - 1];
  // Ignore repeated points at either end when choosing arrow tangents. The
  // drawing retains the whole median, including every turn and hook.
  const after = points.find(p => distance(start, p) >= 9);
  const before = points.slice().reverse().find(p => distance(end, p) >= 9);
  if (!after || !before) return null;
  const lead = 17 / distance(start, after);
  const marker = { x: inside(start.x + (start.x - after.x) * lead), y: inside(start.y + (start.y - after.y) * lead) };
  const dx = (end.x - before.x) / distance(end, before);
  const dy = (end.y - before.y) / distance(end, before);
  const wing = (offset: number) => coords({ x: end.x - 9 * dx - offset * dy, y: end.y - 9 * dy + offset * dx });
  const depart = bearing(after.x - start.x, after.y - start.y);
  const arrive = bearing(end.x - before.x, end.y - before.y);
  const direction = (location(start) === location(end)
    ? "Start in the " + location(start) + " and move " + depart + "."
    : "Start in the " + location(start) + " and finish in the " + location(end) + ".") +
    (depart !== arrive ? " Begin " + depart + " and finish " + arrive + "." : "");
  return {
    start, end, marker, direction,
    path: "M" + points.map(coords).join(" L"),
    arrow: "M" + coords(end) + " L" + wing(5) + " L" + wing(-5) + " Z",
  };
}

type Guide = NonNullable<ReturnType<typeof strokeGuide>>;
type XrayMark = Guide & { number: number };
type XrayMap = {
  guides: Guide[];
  radical: number[];
  strokes: readonly string[];
  all: number[];
};

export function buildXray(mode: string, source?: StrokeSource | null): XrayMap | null {
  if ((mode !== "watch" && mode !== "trace") || !source || !Array.isArray(source.strokes) ||
      !Array.isArray(source.medians) || !source.strokes.length || source.strokes.length !== source.medians.length) return null;
  const guides = [];
  for (const points of source.medians) {
    const guide = strokeGuide(points);
    if (!guide) return null;
    guides.push(guide);
  }
  // Only the source's explicit stroke mapping can identify a radical. Never
  // guess from the shape, the stroke count, or a dictionary radical label.
  const r = source.radStrokes;
  const radical = Array.isArray(r) && r.length < guides.length && new Set(r).size === r.length &&
    r.every(n => Number.isInteger(n) && n >= 0 && n < guides.length) ? [...r].sort((a,b) => a-b) : [];
  return { guides, radical, strokes: source.strokes, all: guides.map((_, i) => i) };
}

// Keep the number near its stroke's start. Only the label moves, never the
// median or the arrow. A leader connects displaced numbers to their starts.
const labelGrid: Point[] = [];
for (let x = 13; x <= 267; x += 13) {
  for (let y = 13; y <= 267; y += 13) labelGrid.push({ x, y });
}
const numberedOverview = new WeakMap<XrayMap, XrayMark[]>();

function overviewMarks(map: XrayMap): XrayMark[] {
  const cached = numberedOverview.get(map);
  if (cached) return cached;
  const placed: XrayMark[] = [];
  for (const [index, guide] of map.guides.entries()) {
    let marker = guide.marker;
    let best = Infinity;
    for (const candidate of [guide.marker, ...labelGrid]) {
      // Keep a clear tip and a gap between labels even on dense characters.
      if (distance(candidate, guide.end) < 18 || placed.some(mark => distance(candidate, mark.marker) < 21)) continue;
      const labelCost = distance(candidate, guide.marker) + 0.35 * distance(candidate, guide.start);
      if (labelCost >= best) continue;
      let cost = labelCost;
      for (const other of map.guides) {
        cost += Math.max(0, 16 - distance(candidate, other.end)) * 2.5;
        if (other !== guide) cost += Math.max(0, 9 - distance(candidate, other.start));
      }
      if (cost < best) { best = cost; marker = candidate; }
    }
    placed.push({ ...guide, marker, number: index + 1 });
  }
  numberedOverview.set(map, placed);
  return placed;
}

export type XraySelection = { index: number | null; radicalOnly: boolean };
export type XrayControl = { label: string; next: XraySelection | null; pressed?: boolean; disabled?: boolean };
export type XrayFrame = {
  marks: XrayMark[];
  outlines: readonly string[];
  focus?: string;
  overview: boolean;
  status: string;
};

export function inspectXray(
  map: XrayMap | null,
  play: "idle" | "played" | "paused" | "playing" | "step",
  selected: XraySelection | null,
): { frame: XrayFrame | null; controls: XrayControl[]; steps: XrayControl[] } {
  const controls: XrayControl[] = [];
  const steps: XrayControl[] = [];
  if (!map) return { frame: null, controls, steps };
  const busy = play !== "idle" && play !== "played";
  controls.push({
    label: "Stroke order X-ray", pressed: !busy && !!selected, disabled: busy,
    next: selected ? null : { index: null, radicalOnly: false },
  });
  if (busy || !selected) return { frame: null, controls, steps };

  const radicalOnly = selected.radicalOnly && map.radical.length > 0;
  const order = radicalOnly ? map.radical : map.all;
  const position = selected.index === null ? 0 : Math.max(0, order.indexOf(selected.index));
  const index = order[position];
  const overview = selected.index === null && order.length > 1;
  if (map.radical.length) {
    const target = selected.index === null ? null : radicalOnly || map.radical.includes(index) ? index : map.radical[0];
    controls.push({ label: "Radical only", pressed: radicalOnly, next: { index: target, radicalOnly: !radicalOnly } });
  }
  if (order.length > 1) {
    controls.push({
      label: "Step through strokes", pressed: !overview,
      next: { index: overview ? index : null, radicalOnly },
    });
    if (!overview) {
      for (const delta of [-1, 1]) {
        const target = order[position + delta];
        steps.push({
          label: delta < 0 ? "Previous" : "Next", disabled: target === undefined,
          next: { index: target ?? index, radicalOnly },
        });
      }
    }
  }
  const guide = map.guides[index];
  const scope = radicalOnly ? "Radical only. " : "";
  const detail = overview
    ? order.length + " strokes. Numbers mark where to start; arrows show the direction."
    : "Stroke " + (index + 1) + " of " + map.strokes.length + ". " + guide.direction;
  return {
    controls, steps,
    frame: {
      overview,
      marks: overview ? order.map(i => overviewMarks(map)[i]) : [{ ...guide, number: index + 1 }],
      outlines: order.map(i => map.strokes[i]),
      focus: overview ? undefined : map.strokes[index],
      status: scope + detail,
    },
  };
}
