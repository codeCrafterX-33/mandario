// The portrait timeline in components/litho/LithoParticleCanvas.tsx. The
// native renderer projects fewer points but keeps the web composition and beats.
export const HOME_MORPH_HEIGHTS = 2.6;
export const HOME_SCRUB_SECONDS = 0.8;
const FOV_FACTOR = 2 * Math.tan(Math.PI / 6);

function clamp01(value: number) {
  "worklet";
  return Math.min(1, Math.max(0, value));
}

// Use one scroll mapping for the WebGL bridge and the native SVG fallback.
// Short screens must still be able to reach the final glyph and its resting pose.
export function homeScrollProgress(scroll: number, range: number, maxScroll: number) {
  "worklet";
  if (!Number.isFinite(scroll) || !Number.isFinite(range) || !Number.isFinite(maxScroll)) {
    return { progress: 0, travel: 0 };
  }
  const distance = Math.max(0, Math.min(scroll, maxScroll));
  return {
    progress: clamp01(distance / Math.max(1, range)),
    travel: clamp01(distance / Math.max(1, Math.min(range * 7 / 6, maxScroll))),
  };
}

function smoothstep(lo: number, hi: number, value: number) {
  "worklet";
  const t = clamp01((value - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
}

function power3InOut(value: number) {
  "worklet";
  const t = clamp01(value);
  return t < 0.5 ? 8 * t ** 4 : 1 - 8 * (1 - t) ** 4;
}

function lerp(a: number, b: number, t: number) {
  "worklet";
  return a + (b - a) * t;
}

type SceneInput = {
  scroll: number; elapsed: number; width: number; height: number;
  range: number; maxScroll: number; reduced: boolean;
};

export function homeParticleScene({ scroll, elapsed, width, height, range, maxScroll, reduced }: SceneInput) {
  "worklet";
  const normalized = homeScrollProgress(reduced ? 0 : scroll, range, maxScroll);
  const progress = normalized.progress * 2;
  const stage = progress < 1 ? 0 : 1;
  const phase = progress - stage;
  const morph = smoothstep(0.01, 0.99, phase);
  const wave = Math.sin(Math.PI * smoothstep(0.1, 0.95, phase)) ** 3;
  const path = normalized.travel * 2;

  let worldX = 0;
  let worldY = 2.2;
  if (path < 1) {
    worldY = lerp(2.2, -0.9, power3InOut(path));
  } else if (path < 1.35) {
    worldY = -0.9;
    worldX = -4.8 * (1 - (1 - (path - 1) / 0.35) ** 3);
  } else {
    const returning = power3InOut((path - 1.35) / 0.65);
    worldX = lerp(-4.8, 0, returning);
    worldY = lerp(-0.9, -0.3, returning);
  }
  const time = reduced ? 0 : Math.max(0, elapsed);
  return {
    stage, morph, wave, width, height, reduced,
    elapsed: time, worldX: worldX * 0.55, worldY: worldY * 0.55,
    cameraZ: reduced ? 12 : 12 + 12 * (1 - clamp01(time / 1.8)) ** 4,
    yaw: 0.14 * Math.sin(time * 0.5), roll: 0.1 * Math.sin(-time * 0.45),
    fit: Math.min(1, width / Math.max(1, height) / 1.25, height / 720),
    span: stage === 0 ? lerp(8.2, 8.4, morph) : lerp(8.4, 8, morph),
  };
}

export type HomeParticleScene = ReturnType<typeof homeParticleScene>;
export type ParticleSeed = readonly [normalX: number, normalY: number, depth: number, scale: number];

export function projectHomeParticle(
  f: HomeParticleScene,
  fromX: number, fromY: number, toX: number, toY: number,
  seed: ParticleSeed,
): readonly [number, number] {
  "worklet";
  const [normalX, normalY, depth, scale] = seed;
  const size = f.span * f.fit * (1 + 4 * f.wave) / 192;
  const x = (lerp(fromX, toX, f.morph) - 150) * size;
  // The exported font samples are Y-up. Perspective flips to screen-down below.
  const y = (lerp(fromY, toY, f.morph) - 123) * size;
  const byYaw = x * Math.cos(f.yaw) + depth * Math.sin(f.yaw);
  const z = -x * Math.sin(f.yaw) + depth * Math.cos(f.yaw);
  const wx = byYaw * Math.cos(f.roll) - y * Math.sin(f.roll);
  const wy = byYaw * Math.sin(f.roll) + y * Math.cos(f.roll);
  const spread = f.wave * 5 * scale;
  const flutter = f.reduced ? 0 : (0.04 + f.wave * 0.16) * (scale * 2 - 1);
  const phase = f.elapsed * scale + scale * 10;
  const px = f.height / (FOV_FACTOR * Math.max(3, f.cameraZ - z));
  return [
    f.width / 2 + px * (wx + f.worldX + normalX * spread + Math.sin(phase) * flutter),
    f.height / 2 - px * (wy + f.worldY + normalY * spread + Math.cos(phase) * flutter),
  ];
}
