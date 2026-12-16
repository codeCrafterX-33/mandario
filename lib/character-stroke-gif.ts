import sharp from "sharp";
import { readWorksheetModel } from "./character-stroke-models";
import { parseWorksheetCharacters, strokeGifLimit, strokeGifSpeeds } from "./worksheet-input";
import type { LocalStrokeData } from "./character-practice-pad";

type Options = { characters: string[]; speed: number; grid: boolean };

export function parseGifRequest(query: URLSearchParams): Options | null {
  const { characters } = parseWorksheetCharacters(query.get("characters"));
  const speed = query.get("speed") ?? "1";
  const grid = query.get("grid") ?? "1";
  if (!characters || characters.length > strokeGifLimit ||
      ["characters", "speed", "grid"].some(key => query.getAll(key).length > 1) ||
      !strokeGifSpeeds.includes(speed) ||
      !["0", "1"].includes(grid)) return null;
  return { characters, speed: Number(speed), grid: grid === "1" };
}

const jade = "#244e41", seal = "#963e2a", guide = "#d8d0c2";

/** Reveal only the ink inside this exact outline, following its ordered median.
 * The width and inverted y axis match Mandario's 280-unit writing pad. */
function strip(model: LocalStrokeData, side: number, steps: number, options: Options) {
  const { strokes, medians } = model;
  const paths = strokes.map((path, i) => {
    if (!/^[MQLCZ0-9 .,\-]+$/.test(path)) throw Error("Invalid stroke outline");
    return `<path id="p${i}" d="${path}"/><clipPath id="clip${i}"><path d="${path}"/></clipPath>`;
  }).join("");
  const paper = `<rect width="280" height="280" fill="#fffdf8"/>` +
    (options.grid ? `<path d="M0 140H280 M140 0V280 M0 0L280 280 M280 0L0 280" stroke="${guide}" stroke-width="1.5" stroke-dasharray="5 5"/>` : "");
  const ink = (i: number, color: string) => `<use xlink:href="#p${i}" fill="${color}"/>`;
  const delay: number[] = [];
  const frames: string[] = [];
  function frame(done: number, active: string, ms: number) {
    const outlines = strokes.map((_,i) => ink(i, i < done ? jade : guide)).join("");
    frames.push(`<g transform="translate(0 ${frames.length * 280})">${paper}
      <g transform="translate(21 21) scale(0.232421875 -0.232421875) translate(0 -900)">${outlines}${active}</g></g>`);
    delay.push(Math.round(ms / options.speed / 10) * 10);
  }

  frame(0, "", 300);
  medians.forEach((points, i) => {
    const length = points.slice(1).reduce((n,[x,y],j) => n + Math.hypot(x-points[j][0], y-points[j][1]), 0);
    const path = "M" + points.map(([x,y]) => x + " " + y).join("L");
    for (let step = 1; step < steps; step++) {
      const revealed = length * step / steps;
      frame(i, `<path clip-path="url(#clip${i})" d="${path}" fill="none" stroke="${seal}"
        stroke-width="150" stroke-dasharray="${revealed} ${length + 1}" stroke-linecap="round" stroke-linejoin="round"/>`, 400 / steps);
    }
    frame(i, ink(i, seal), 400 / steps + 160);
  });
  frame(strokes.length, "", 900);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${side}" height="${side * frames.length}" viewBox="0 0 280 ${280 * frames.length}">
    <defs>${paths}</defs>${frames.join("")}</svg>`;
  return { svg, delay };
}

/** Keep one modest animation in memory, rasterising a single character at a time.
 * Only registered Mandario data is rendered; never accept user-supplied SVG or URLs. */
export async function renderStrokeGif(options: Options, signal?: AbortSignal): Promise<Buffer | null> {
  if (!options.characters.length || options.characters.length > strokeGifLimit) return null;
  const models: LocalStrokeData[] = [];
  for (const glyph of options.characters) {
    signal?.throwIfAborted();
    const model = await readWorksheetModel(glyph);
    if (!model || model.strokes.length > 32) return null;
    models.push(model);
  }

  // Prefer fluid in-stroke drawing for short sets and legible per-stroke
  // keyframes for very long ones. Even six complex forms keep every stroke.
  const strokes = models.reduce((sum,m) => sum + m.strokes.length, 0);
  const steps = Math.max(1, Math.min(6, Math.floor(156 / strokes)));
  const count = strokes * steps + 2 * models.length;
  const side = Math.min(280, 2 * Math.floor(Math.sqrt(6_000_000 / count) / 2));
  const raw = Buffer.alloc(side * side * count * 3);
  const delays: number[] = [];

  for (const model of models) {
    signal?.throwIfAborted();
    const {svg,delay} = strip(model, side, steps, options);
    const pixels = await sharp(Buffer.from(svg)).removeAlpha().raw().toBuffer();
    pixels.copy(raw, delays.length * side * side * 3);
    delays.push(...delay);
  }
  signal?.throwIfAborted();
  const gif = await sharp(raw, { raw: { width: side, height: side * count, channels: 3, pageHeight: side } })
    .gif({ delay: delays, loop: 0, colours: 32, effort: 1, dither: 0, keepDuplicateFrames: true }).toBuffer();
  // Keep the stroke-source credit with the downloaded file (GIF comment block).
  const credit = Buffer.from("Mandario | Hanzi Writer Data / Make Me a Hanzi | (c) 1999 Arphic Technology Co., Ltd. | Arphic Public License");
  return Buffer.concat([gif.subarray(0,-1), Buffer.from([0x21,0xfe,credit.length]), credit, Buffer.from([0,0x3b])]);
}
