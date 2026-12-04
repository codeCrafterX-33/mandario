import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import sharp from 'sharp';
import { hsk2Lessons } from '../lib/chinese-course';

test('HSK 2 activity illustrations are complete, accessible, versioned, and within the image budget', async () => {
  const illustrated = hsk2Lessons[1].words.filter(word => word.image);
  assert.equal(illustrated.length, 15);
  assert.equal(illustrated.length, hsk2Lessons[1].words.length);
  const counted = new Set<string>();
  let totalBytes = 0;
  for (const word of illustrated) {
    const { src, alt } = word.image!;
    assert.ok(alt.length > 15 && !/[\u4e00-\u9fff]/.test(alt));
    const url = new URL(src);
    assert.equal(url.protocol, 'https:');
    assert.equal(url.hostname, 'res.cloudinary.com');
    const match = url.pathname.match(/\/image\/upload\/.*\/mandario\/course-images\/hsk-2\/([a-z]+)-([a-f0-9]{12})\.webp$/);
    assert.ok(match, src);
    const file = readFileSync(path.join(process.cwd(), 'public/images/mandario/course/hsk-2', `${match[1]}.webp`));
    assert.equal(createHash('sha256').update(file).digest('hex').slice(0, 12), match[2]);
    const meta = await sharp(file).metadata();
    assert.equal(meta.format, 'webp');
    assert.equal(meta.width, 640);
    assert.equal(meta.height, 640);
    assert.ok(file.length < 100_000, `${word.hanzi} exceeds 100KB`);
    if (!counted.has(src)) totalBytes += file.length;
    counted.add(src);
  }
  assert.equal(counted.size, 12);
  assert.ok(totalBytes < 750_000, 'The full lesson must stay below 750KB of unique images');
  for (const hanzi of ['得', '吧', '觉得', '一起', '快', '慢', '快乐', '运动', '玩']) {
    assert.ok(illustrated.find(word => word.hanzi === hanzi)?.example?.zh, `Missing context for ${hanzi}`);
  }
  assert.ok(hsk2Lessons.filter(l => l.number !== 2).every(l => l.words.every(w => !w.image)));
});
