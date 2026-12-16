import { join } from "node:path";
import sharp from "sharp";

let artwork: Promise<string> | undefined;

/** The Character Lab's own bamboo painting. Bake a modest, self-contained
 * JPEG so print preview and PDF need no external image at render time. */
export function worksheetArtwork() {
  return artwork ??= sharp(join(process.cwd(), "public/character-lab/quiet-strokes.webp"))
    .resize(960, 172, { fit: "cover", position: "centre" })
    .jpeg({ quality: 82 })
    .toBuffer()
    .then(image => "data:image/jpeg;base64," + image.toString("base64"))
    .catch(error => { artwork = undefined; throw error; });
}
