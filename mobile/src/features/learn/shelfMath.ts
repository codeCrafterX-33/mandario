// The responsive shelf uses the same wheel geometry and damping as BookShelfHero on web.
export function smoothstep(x: number): number {
  "worklet";
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

export function mod(n: number, m: number): number {
  "worklet";
  return ((n % m) + m) % m;
}

export type ShelfDimensions = {
  height: number;
  spine: number;
  depth: number;
  gap: number;
};

export function shelfDistance(index: number, position: number, copies: number) {
  "worklet";
  return mod(index - position + copies / 2, copies) - copies / 2;
}

// A closed spine is already outside the stage at this radius, even before
// accounting for the extra space the open cover pushes it out by. Keep the
// wrap point beyond that edge and only repeat short shelves when necessary.
export function shelfWindow(count: number, width: number, dims: ShelfDimensions) {
  const pitch = Math.max(1, dims.spine + dims.gap);
  const radius = Math.max(1, (width + dims.spine) / (2 * pitch));
  const copies = count === 1 ? 1 : count * Math.ceil((2 * radius + 2) / count);
  const mounted = Math.min(copies, 2 * Math.ceil(width / (2 * pitch)) + 7);
  return { radius, copies, mounted };
}

export function selectShelfBook(target: number, index: number, count: number) {
  "worklet";
  const current = Math.round(target);
  const offset = index - mod(current, count);
  if (offset > count / 2) return current + offset - count;
  if (offset < -count / 2) return current + offset + count;
  return current + offset;
}

export function advanceShelf(position: number, target: number, milliseconds: number, dragging: boolean, reduced: boolean) {
  "worklet";
  const delta = target - position;
  if (Math.abs(delta) < 1e-4) return target;
  const rate = reduced ? 100 : dragging ? 18 : 5.2;
  return position + delta * (1 - Math.exp(-rate * Math.min(50, milliseconds) / 1000));
}

export function bookPose(relative: number, dims: ShelfDimensions) {
  "worklet";
  const step = Math.abs(relative) < 1
    ? (relative + Math.sin(Math.PI * relative) / Math.PI) / 2
    : Math.sign(relative) / 2;
  const open = smoothstep(1 - Math.abs(relative));
  return {
    x: relative * (dims.spine + dims.gap) + (dims.depth - dims.spine + 1.6 * dims.gap) * step,
    y: -open * 0.025 * dims.height,
    z: open * 0.2 * dims.height,
    open,
    roll: -4.5 * open,
    layer: Math.round(100 - Math.abs(relative) * 4),
  };
}

export function faceMatrix(pose: ReturnType<typeof bookPose>, dims: ShelfDimensions, cover: boolean) {
  "worklet";
  // The closed spines only translate. Keep the same perspective projection
  // without computing four trigonometric functions for each one every frame.
  if (!cover && pose.open === 0) {
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, pose.x, 0, 0, 1 - dims.depth / 4400];
  }
  const yaw = Math.PI / 2 * ((cover ? 1 : 0) - pose.open);
  const roll = pose.roll * Math.PI / 180;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosZ = Math.cos(roll);
  const sinZ = Math.sin(roll);
  const offset = (cover ? dims.spine : dims.depth) / 2;
  const depth = pose.z + cosY * offset;
  // Project each face under the shared camera. Native sibling order is set by
  // zIndex, so retain the perspective divide without translating layer depth.
  return [
    cosZ * cosY, sinZ * cosY, 0, sinY / 2200,
    -sinZ, cosZ, 0, 0,
    0, 0, 1, 0,
    pose.x + cosZ * sinY * offset, pose.y + sinZ * sinY * offset, 0, 1 - depth / 2200,
  ];
}

// Web opens from the transformed cover's getBoundingClientRect(), not the
// middle of the shelf. Project the same four corners, even mid-turn.
export function shelfCoverBounds(
  position: number,
  dims: ShelfDimensions,
  stage: { pageX: number; pageY: number; width: number; height: number },
) {
  "worklet";
  const pose = bookPose(Math.round(position) - position, dims);
  const m = faceMatrix(pose, dims, true);
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (let i = 0; i < 4; i++) {
    const x = (i & 1 ? 1 : -1) * dims.depth / 2;
    const y = (i & 2 ? 1 : -1) * dims.height / 2;
    const w = m[3] * x + m[15];
    const px = stage.pageX + stage.width / 2 + (m[0] * x + m[4] * y + m[12]) / w;
    const py = stage.pageY + stage.height / 2 + (m[1] * x + m[5] * y + m[13]) / w;
    left = Math.min(left, px);
    top = Math.min(top, py);
    right = Math.max(right, px);
    bottom = Math.max(bottom, py);
  }
  return { left, top, right, bottom };
}

// Match the inset reveal with two full-size layers. The parent scales the
// clipping window; the inverse transform keeps text and artwork at 1:1.
export function shelfReveal(
  rect: ReturnType<typeof shelfCoverBounds> | null,
  width: number,
  height: number,
  progress: number,
) {
  "worklet";
  if (!rect || progress >= 1 || width <= 0 || height <= 0) {
    return { frame: { borderRadius: 0, transform: [] }, content: { transform: [] } };
  }
  const t = 1 - progress;
  const left = Math.max(0, rect.left) * t;
  const top = Math.max(0, rect.top) * t;
  const right = Math.max(0, width - rect.right) * t;
  const bottom = Math.max(0, height - rect.bottom) * t;
  const sx = Math.max(1, width - left - right) / width;
  const sy = Math.max(1, height - top - bottom) / height;
  const dx = (left - right) / 2, dy = (top - bottom) / 2;
  const ox = (rect.left + rect.right - width) / 2;
  const oy = (rect.top + rect.bottom - height) / 2;
  return {
    frame: {
      borderRadius: 4 * t,
      transform: [
        { translateX: ox }, { translateY: oy }, { rotate: `${-4.5 * t}deg` },
        { translateX: dx - ox }, { translateY: dy - oy }, { scaleX: sx }, { scaleY: sy },
      ],
    },
    content: { transform: [{ scaleX: 1 / sx }, { scaleY: 1 / sy }, { translateX: -dx }, { translateY: -dy }] },
  };
}
