// Shared by the DOM and the native UI runtime. Keep these worklets free of platform imports.
const CARD_OFFSETS = [-3, -2, -1, 0, 1, 2, 3];

export function carouselWindow<T>(items: T[], activeIndex: number) {
  const unique = new Map<number, T>();
  for (const offset of CARD_OFFSETS) {
    const index = (activeIndex + offset + items.length) % items.length;
    if (items[index]) unique.set(index, items[index]);
  }
  return [...unique.entries()].map(([index, item]) => ({ index, item }));
}

export function wrappedOffset(offset: number, count: number) {
  "worklet";
  if (count < 1) return 0;
  return ((offset + count / 2) % count + count) % count - count / 2;
}

export function carouselDrag(dx: number, width: number) {
  "worklet";
  const travel = Math.min(width * 0.5, 280);
  return Math.max(-0.9, Math.min(0.9, -dx / travel));
}

export function carouselStep(position: number, target: number, count: number, elapsed: number, dragging: boolean) {
  "worklet";
  const distance = wrappedOffset(target - position, count);
  if (Math.abs(distance) < 0.001) return target;
  // Match the bookshelf's quick drag response and eased release.
  return position + distance * (1 - Math.exp(-(dragging ? 18 : 5.2) * elapsed));
}

export function carouselRadius(width: number, narrow: boolean) {
  "worklet";
  return Math.min(width * (narrow ? 0.69 : 0.74), 520);
}

export function carouselPose(offset: number, radius: number, narrow: boolean) {
  "worklet";
  const distance = Math.abs(offset);
  const angle = offset * 42;
  const radians = (angle * Math.PI) / 180;
  const x = Math.sin(radians) * radius;
  const z = Math.cos(radians) * radius - radius;
  const centerFactor = Math.max(0, 1 - distance);
  // Recede neighboring cards on phones so their edges do not form a single band.
  const scale = narrow ? 0.82 + 0.18 * centerFactor : 1;
  const opacity = Math.min(1, Math.max(0, (2.85 - distance) * 2));
  return { angle, radians, x, z, centerFactor, scale, opacity, zIndex: 100 - Math.round(distance * 10) };
}

const palettes = [
  { start: "#0d3a2f", end: "#0f1822", accent: "#34d399", glow: 0.34 },
  { start: "#3f290b", end: "#1a1714", accent: "#fbbf24", glow: 0.36 },
  { start: "#132c52", end: "#0f172a", accent: "#60a5fa", glow: 0.36 },
  { start: "#321847", end: "#151828", accent: "#f472b6", glow: 0.34 },
  { start: "#134e4a", end: "#162235", accent: "#5eead4", glow: 0.3 },
];

export function carouselPalette(hskLevel: number) {
  return palettes[hskLevel - 1] ?? palettes[4];
}

export function vocabularyMasteryLabel(masteryLevel: number | undefined) {
  if (masteryLevel === undefined) return "New";
  if (masteryLevel >= 5) return "Mastered";
  if (masteryLevel >= 3) return "Familiar";
  return "Learning";
}
