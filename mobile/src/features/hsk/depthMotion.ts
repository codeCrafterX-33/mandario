const stops = {
  x: [117, 73, 48, 32, 21, 12, 5],
  y: [59, 52, 48, 45, 43, 42, 41],
  scale: [1.35, 1, .72, .53, .39, .28, .18],
  blur: [0, 0, 1, 3, 5, 8, 12],
  opacity: [0, 1, 1, 1, .8, .45, 0],
};

export function wrapLevel(index: number) {
  "worklet";
  return ((index % 6) + 6) % 6;
}

export function depthPose(index: number, position: number) {
  "worklet";
  let depth = wrapLevel(index - position);
  if (depth > 5) depth -= 6;
  const key = depth + 1;
  const a = Math.floor(key);
  const b = Math.min(6, a + 1);
  const blend = (values: number[]) => values[a] + (values[b] - values[a]) * (key - a);
  return {
    depth, x: blend(stops.x), y: blend(stops.y), scale: blend(stops.scale),
    blur: blend(stops.blur), opacity: blend(stops.opacity),
    layer: 100 - Math.round(depth * 10),
  };
}

export function advanceDepth(position: number, target: number, milliseconds: number, reduced: boolean) {
  "worklet";
  const delta = target - position;
  if (reduced || Math.abs(delta) < .0004) return target;
  return position + delta * (1 - Math.exp(-Math.min(50, milliseconds) * .0072));
}
