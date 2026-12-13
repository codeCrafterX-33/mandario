// Shared by the web canvas and the offline mobile WebView. Only the sampler
// needs a DOM; it has no module dependencies so it can run inside the WebView.
export const PARTICLE_VERTEX_SHADER = /* glsl */ `
  attribute vec3 position2;
  attribute vec3 position3;
  attribute float scale;

  uniform float uProgress;
  uniform float uIntro;
  uniform float uTime;
  uniform vec2 uCursor;
  uniform vec3 uColorA;
  uniform vec3 uColorD;

  varying float vScale;
  varying float vZ;
  varying float vVawe;
  varying vec3 vColor;

  void main() {
    float progress = uProgress * 1.999;
    float f = fract(progress);

    vec3 posA = mix(position, position2, step(1.0, progress));
    vec3 posB = mix(position2, position3, step(1.0, progress));
    vec3 mixed = mix(posA, posB, smoothstep(0.01, 0.99, f));

    float vawe = sin(smoothstep(0.1, 0.95, f) * 3.14159265);
    vawe = vawe * vawe * vawe;

    vec3 pos = mixed * (1.0 + vawe * 4.0);
    vec4 world = modelMatrix * vec4(pos, 1.0);
    world.xyz += normalize(normal) * vawe * 5.0 * scale;

    float sf = scale * 2.0 - 1.0;
    float off = scale * 10.0;
    float intensity = (0.04 + vawe * 0.16) * sf;
    world.x += sin(uTime * scale + off) * intensity;
    world.y += cos(uTime * scale + off) * intensity;

    vec2 diff = world.xy - uCursor;
    float near = 1.0 - smoothstep(0.0, 3.8, length(diff));
    world.xyz += normalize(vec3(diff, 1.0)) * near * (0.45 + vawe);

    float size = clamp(5.5 * scale, 2.0, 5.5);
    gl_PointSize = 1.4 * (size + (sin(uTime * 4.0 + off) * 0.5 + 0.5) * 1.6 * sf - 1.2 * vawe * sf) + near * 10.0;

    float colorMix = clamp(sin(world.x * 0.45 + world.y * 0.35 + uTime * 0.6) * 0.5 + 0.5, 0.0, 1.0);
    vColor = mix(uColorD, uColorA, colorMix);
    vScale = scale;
    vZ = world.z;
    vVawe = vawe;

    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uIntro;
  uniform float uOpacity;

  varying float vScale;
  varying float vZ;
  varying float vVawe;
  varying vec3 vColor;

  void main() {
    float strength = smoothstep(0.68, 0.82, 1.0 - 2.0 * distance(gl_PointCoord, vec2(0.5)));
    if (strength <= 0.001) discard;

    float a = vScale * uIntro * uOpacity;
    a *= (1.0 - smoothstep(1.0, -3.0, vZ) * 0.8) * (1.0 - vVawe * 0.3);

    gl_FragColor = vec4(vColor * strength, a);
  }
`;

export function sampleHanziPositions(char: string, count: number, worldSize: number): Float32Array {
  const size = 256;
  const offscreen = document.createElement("canvas");
  offscreen.width = size;
  offscreen.height = size;
  const ctx = offscreen.getContext("2d");

  const out = new Float32Array(count * 3);
  if (!ctx) return out;

  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 ${Math.round(size * 0.78)}px "PingFang SC", "Noto Sans SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`;
  ctx.fillText(char, size / 2, size / 2 + 6);

  const { data } = ctx.getImageData(0, 0, size, size);
  const candidates: number[] = [];
  const weights: number[] = [];
  let minX = size;
  let maxX = 0;
  let minY = size;
  let maxY = 0;

  for (let y = 1; y < size - 1; y += 1) {
    for (let x = 1; x < size - 1; x += 1) {
      const idx = y * size + x;
      const lum = data[idx * 4];
      if (lum > 40) {
        const isEdge =
          data[(idx - 1) * 4] <= 40 ||
          data[(idx + 1) * 4] <= 40 ||
          data[(idx - size) * 4] <= 40 ||
          data[(idx + size) * 4] <= 40;
        candidates.push(idx);
        weights.push(isEdge ? 4.0 : 1.0);
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (candidates.length === 0) return out;

  const cdf = new Float64Array(candidates.length);
  let totalWeight = 0;
  for (let i = 0; i < candidates.length; i += 1) {
    totalWeight += weights[i];
    cdf[i] = totalWeight;
  }

  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const span = Math.max(maxX - minX, maxY - minY, 1);
  const scale = worldSize / span;

  for (let n = 0; n < count; n += 1) {
    const target = Math.random() * totalWeight;
    let lo = 0;
    let hi = cdf.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    const idx = candidates[lo];
    const px = (idx % size) + (Math.random() - 0.5);
    const py = Math.floor(idx / size) + (Math.random() - 0.5);
    out[n * 3] = (px - cx) * scale;
    out[n * 3 + 1] = -(py - cy) * scale;
    out[n * 3 + 2] = (Math.random() - 0.5) * 0.45;
  }

  return out;
}
