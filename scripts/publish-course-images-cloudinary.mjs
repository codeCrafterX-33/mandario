/** Publish pre-compressed lesson illustrations and replace local image URLs.
 * Usage: node scripts/publish-course-images-cloudinary.mjs --track=hsk-2
 * Originals stay outside the repo; only optimized WebPs are uploaded.
 */
import { config } from 'dotenv';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

config({ path: ['.env.local', '.env'], quiet: true });
const track = process.argv.find(arg => arg.startsWith('--track='))?.slice(8);
if (!['elementary-1', 'hsk-1', 'hsk-2', 'hsk-3'].includes(track)) throw new Error('Pass a supported --track');
const cloud = process.env.CLOUDINARY_CLOUD_NAME;
const key = process.env.CLOUDINARY_API_KEY;
const secret = process.env.CLOUDINARY_API_SECRET;
if (!cloud || !key || !secret) throw new Error('Cloudinary image publishing configuration is missing');
const prefix = `/images/mandario/course/${track}/`;
const assetRoot = path.resolve(`public${prefix}`);
const lessonsDir = `content/course/${track}/lessons`;
const uploaded = new Map();

for (const filename of readdirSync(lessonsDir).filter(name => /^lesson-\d+\.json$/.test(name))) {
  const lessonPath = path.join(lessonsDir, filename);
  const lesson = JSON.parse(readFileSync(lessonPath, 'utf8'));
  let changed = false;
  for (const word of lesson.words) {
    const src = word.image?.src;
    if (!src?.startsWith(prefix)) continue;
    const localPath = path.resolve('public', src.slice(1));
    if (path.dirname(localPath) !== assetRoot || !localPath.endsWith('.webp')) {
      throw new Error('Lesson images must be WebPs directly inside their track image folder');
    }
    if (!uploaded.has(src)) {
      const bytes = readFileSync(localPath);
      const meta = await sharp(bytes).metadata();
      if (meta.format !== 'webp' || meta.width > 640 || meta.height > 640 || bytes.length > 150_000) {
        throw new Error(`${filename}: compress illustrations to WebP, at most 640px and 150KB, before uploading`);
      }
      const digest = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
      const params = {
        overwrite: 'false',
        public_id: `mandario/course-images/${track}/${path.basename(localPath, '.webp')}-${digest}`,
        timestamp: String(Math.floor(Date.now() / 1000)),
        unique_filename: 'false',
      };
      const canonical = Object.entries(params).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join('&');
      const signature = createHash('sha1').update(canonical + secret).digest('hex');
      const form = new FormData();
      for (const [k, v] of Object.entries({ ...params, api_key: key, signature })) form.set(k, v);
      form.set('file', new Blob([bytes], { type: 'image/webp' }), path.basename(localPath));
      const response = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, {
        method: 'POST', body: form, signal: AbortSignal.timeout(60000),
      });
      const result = await response.json();
      if (!response.ok || !result.secure_url?.startsWith(`https://res.cloudinary.com/${cloud}/image/upload/`)) {
        throw new Error(`Image upload failed (${response.status})`);
      }
      uploaded.set(src, result.secure_url);
      console.log(`${path.basename(localPath)}: uploaded ${bytes.length} bytes`);
    }
    word.image.src = uploaded.get(src);
    changed = true;
  }
  if (changed) writeFileSync(lessonPath, `${JSON.stringify(lesson, null, 2)}\n`);
}
console.log(JSON.stringify({ track, imagesPublished: uploaded.size }));
