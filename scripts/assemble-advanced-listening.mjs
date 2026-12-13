import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const tracks = ['hsk-5', 'hsk-6'];
const requested = process.argv.slice(2);
if (requested.some(track => !tracks.includes(track))) throw new Error('Expected hsk-5 or hsk-6.');

function writeJson(filename, data) {
  writeFileSync(filename + '.tmp', JSON.stringify(data, null, 2) + '\n');
  renameSync(filename + '.tmp', filename);
}

function readJson(filename) {
  return JSON.parse(readFileSync(filename, 'utf8'));
}

const sampleRate = 24000;
function decode(filename) {
  return execFileSync('ffmpeg', [
    '-v', 'error', '-i', filename, '-map', '0:a:0', '-f', 's16le',
    '-ar', String(sampleRate), '-ac', '1', 'pipe:1',
  ], { maxBuffer: 16 * 1024 * 1024 });
}

for (const track of requested.length ? requested : tracks) {
  const courseDir = path.join('content/course', track);
  const manifestPath = path.join(courseDir, 'audio-manifest.json');
  const manifest = readJson(manifestPath);
  if (Object.keys(manifest).some(key => key.startsWith('dialogue:') && key.includes('-lab-line-'))) {
    throw new Error(track + ' uses dedicated dialogue recordings. Rebuilding from lesson audio would replace the reviewed takes.');
  }
  const audioDir = path.join('public/audio', track);
  const lessonsDir = path.join(courseDir, 'lessons');
  const lessons = readdirSync(lessonsDir).filter(name => /^lesson-\d+\.json$/.test(name))
    .sort().map(name => readJson(path.join(lessonsDir, name)));
  const metadata = {};

  for (const lesson of lessons) {
    const id = lesson.slug;
    const parts = [];
    const starts = [];
    let bytes = 0;
    for (const [blockIndex, block] of lesson.texts.entries()) {
      for (const [index, line] of block.lines.entries()) {
        if (bytes) {
          const seconds = index === 0 && blockIndex > 0 ? 1.5 : 0.28;
          const gap = Buffer.alloc(Math.round(seconds * sampleRate) * 2);
          parts.push(gap);
          bytes += gap.length;
        }
        starts.push(Number((bytes / (2 * sampleRate)).toFixed(3)));
        const key = (index % 2 ? 'male:' : 'female:') + line.chinese.trim();
        const url = manifest[key];
        if (!url) throw new Error('Missing source recording for ' + id + ', line ' + starts.length);
        const source = path.join(audioDir, path.basename(url));
        const pcm = decode(source);
        if (pcm.length < sampleRate / 2) throw new Error('Empty or truncated source: ' + source);
        parts.push(pcm);
        bytes += pcm.length;
      }
    }
    const spoken = Buffer.concat(parts);
    const hash = createHash('sha256').update(spoken).digest('hex').slice(0, 12);
    const filename = id + '-lab-' + hash + '.mp3';
    const output = path.join(audioDir, filename);
    if (!existsSync(output)) {
      execFileSync('ffmpeg', [
        '-y', '-v', 'error', '-f', 's16le', '-ar', String(sampleRate), '-ac', '1',
        '-i', 'pipe:0', '-c:a', 'libmp3lame', '-b:a', '64k', output + '.tmp.mp3',
      ], { input: spoken });
      renameSync(output + '.tmp.mp3', output);
    }
    const expectedDuration = bytes / (2 * sampleRate);
    if (Math.abs(decode(output).length / (2 * sampleRate) - expectedDuration) > 0.12) {
      throw new Error('Unexpected assembled duration for ' + id);
    }
    const audioKey = 'dialogue:' + id + '-lab';
    if (!manifest[audioKey]?.endsWith('/' + filename)) manifest[audioKey] = '/audio/' + track + '/' + filename;
    metadata[id] = { starts, targetSeconds: Math.round(expectedDuration) };
  }

  mkdirSync('content/listening/advanced', { recursive: true });
  writeJson(manifestPath, manifest);
  writeJson(path.join('content/listening/advanced', track + '-timings.json'), metadata);
  console.log(track + ': assembled and decoded ' + lessons.length + ' recordings.');
}
