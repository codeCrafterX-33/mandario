import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');

export function listeningLineRanges(episode, duration) {
  if (!Number.isFinite(duration) || duration <= 0 || !episode.lines.length ||
      episode.starts.length !== episode.lines.length) {
    throw new Error('Every spoken turn needs a reviewed start time.');
  }
  return episode.starts.map((start, index) => {
    const end = episode.starts[index + 1] ?? duration;
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 ||
        end > duration || end <= start || (index === 0 && start !== 0)) {
      throw new Error('Line start times must increase within the full recording.');
    }
    return { start, end };
  });
}

function durationOf(filename) {
  return Number(execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', filename,
  ], { encoding: 'utf8' }).trim());
}

export function listeningClipFilter(start, end) {
  const fadeOut = Math.max(0, end - start - 0.012);
  return `atrim=start=${start}:end=${end},asetpts=PTS-STARTPTS,afade=t=in:d=0.012,afade=t=out:st=${fadeOut}:d=0.012`;
}

function writeJson(filename, value) {
  writeFileSync(filename + '.tmp', JSON.stringify(value, null, 2) + '\n');
  renameSync(filename + '.tmp', filename);
}

export function splitListeningLines(id, episode, source, manifest) {
  const track = episode.trackId ?? 'hsk-1';
  const audioDir = path.dirname(source);
  const duration = durationOf(source);
  const ranges = listeningLineRanges(episode, duration);
  const sourceHash = createHash('sha256').update(readFileSync(source)).digest('hex');
  const lineAudioKeys = [];

  ranges.forEach(({ start, end }, index) => {
    const number = String(index + 1).padStart(2, '0');
    const hash = createHash('sha256').update(sourceHash + ':' + start + ':' + end + ':v2').digest('hex').slice(0, 12);
    const clipName = id + '-line-' + number + '-' + hash + '.mp3';
    const output = path.join(audioDir, clipName);
    if (!existsSync(output)) {
      execFileSync('ffmpeg', [
        '-y', '-v', 'error', '-i', source,
        '-af', listeningClipFilter(start, end),
        '-map_metadata', '-1', '-ar', '48000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '192k', output,
      ]);
    }
    if (Math.abs(durationOf(output) - (end - start)) > 0.12) {
      throw new Error('Unexpected duration for ' + clipName);
    }
    const key = 'dialogue:' + id + '-line-' + number;
    if (!manifest[key]?.endsWith('/' + clipName)) manifest[key] = '/audio/' + track + '/' + clipName;
    lineAudioKeys.push(key);
  });
  return lineAudioKeys;
}

function main() {
  const contentDir = path.join(root, 'content/listening');
  const ids = process.argv.slice(2);
  const filenames = ids.length ? ids.map(id => {
    if (!/^[a-z0-9-]+$/.test(id)) throw new Error('Invalid episode name.');
    return id + '.json';
  }) : readdirSync(contentDir).filter(name => name.endsWith('.json'));
  let total = 0;

  for (const filename of filenames) {
    const episodePath = path.join(contentDir, filename);
    const episode = JSON.parse(readFileSync(episodePath, 'utf8'));
    const id = path.basename(filename, '.json');
    const track = episode.trackId ?? 'hsk-1';
    if (!['hsk-1', 'hsk-2', 'hsk-3', 'hsk-4'].includes(track)) throw new Error('Unsupported listening track.');
    const manifestPath = path.join(root, 'content/course', track, 'audio-manifest.json');
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    const fullUrl = manifest[episode.audioKey];
    if (!fullUrl) throw new Error('Missing recording for ' + id);
    const source = path.join(root, 'public/audio', track, path.basename(fullUrl));
    const lineAudioKeys = splitListeningLines(id, episode, source, manifest);
    total += lineAudioKeys.length;

    // Publish additional manifest entries before making the episode refer to them.
    writeJson(manifestPath, manifest);
    writeJson(episodePath, { ...episode, lineAudioKeys });
    console.log(id + ': ' + lineAudioKeys.length + ' separate line recordings');
  }
  console.log('Verified ' + total + ' line recordings.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
