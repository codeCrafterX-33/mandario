/**
 * Upload neural Mandarin MP3s for course tracks
 * to Cloudinary (`resource_type: "video"`, public CDN delivery) and update
 * each track's `audio-manifest.json` with their `secure_url`s.
 *
 * Uses a per-track resumable checkpoint in `tmp/` so re-runs only upload new files.
 * Usage:
 *   node scripts/publish-course-audio-cloudinary.mjs
 *   node scripts/publish-course-audio-cloudinary.mjs --track=hsk-1
 */

import { config } from 'dotenv';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';

config({ path: ['.env.local', '.env'], quiet: true });

const listeningOnly = process.argv.includes('--listening');
const credentialsPrefix = listeningOnly ? 'LISTENING_CLOUDINARY_' : 'CLOUDINARY_';
const cloud = process.env[credentialsPrefix + 'CLOUD_NAME'];
const key = process.env[credentialsPrefix + 'API_KEY'];
const secret = process.env[credentialsPrefix + 'API_SECRET'];
if (!cloud || !key || !secret) {
  throw new Error('Cloudinary configuration missing for ' + credentialsPrefix);
}

const TRACK_CONFIGS = {
  ...Object.fromEntries(['hsk-5', 'hsk-6'].map(trackId => [trackId, {
    manifestPath: `content/course/${trackId}/audio-manifest.json`,
    audioDir: `public/audio/${trackId}`,
    localPrefix: `/audio/${trackId}/`,
    cloudFolder: `mandario/course-audio/${trackId}`,
    checkpointPath: `tmp/${trackId.replace('-', '')}-audio-cloudinary-checkpoint.json`,
  }])),
  'hsk-4': {
    manifestPath: 'content/course/hsk-4/audio-manifest.json',
    audioDir: 'public/audio/hsk-4', localPrefix: '/audio/hsk-4/',
    cloudFolder: 'mandario/course-audio/hsk-4',
    checkpointPath: 'tmp/hsk4-audio-cloudinary-checkpoint.json',
  },
  'hsk-3': {
    manifestPath: 'content/course/hsk-3/audio-manifest.json',
    audioDir: 'public/audio/hsk-3', localPrefix: '/audio/hsk-3/',
    cloudFolder: 'mandario/course-audio/hsk-3',
    checkpointPath: 'tmp/hsk3-audio-cloudinary-checkpoint.json',
  },
  'hsk-2': {
    manifestPath: 'content/course/hsk-2/audio-manifest.json',
    audioDir: 'public/audio/hsk-2', localPrefix: '/audio/hsk-2/',
    cloudFolder: 'mandario/course-audio/hsk-2',
    checkpointPath: 'tmp/hsk2-audio-cloudinary-checkpoint.json',
  },
  'elementary-1': {
    manifestPath: 'content/course/elementary-1/audio-manifest.json',
    audioDir: 'public/audio/course',
    localPrefix: '/audio/course/',
    cloudFolder: 'mandario/course-audio',
    checkpointPath: 'tmp/course-audio-cloudinary-checkpoint.json',
  },
  'hsk-1': {
    manifestPath: 'content/course/hsk-1/audio-manifest.json',
    audioDir: 'public/audio/hsk-1',
    localPrefix: '/audio/hsk-1/',
    cloudFolder: 'mandario/course-audio/hsk-1',
    checkpointPath: 'tmp/hsk1-audio-cloudinary-checkpoint.json',
  },
};

const trackArg = process.argv.find((arg) => arg.startsWith('--track='));
const requestedTrack = trackArg ? trackArg.slice('--track='.length) : null;
const force = process.argv.includes('--force');
if (requestedTrack && !TRACK_CONFIGS[requestedTrack]) {
  throw new Error(`Unknown track "${requestedTrack}". Expected one of: ${Object.keys(TRACK_CONFIGS).join(', ')}`);
}

const trackIds = requestedTrack ? [requestedTrack] : Object.keys(TRACK_CONFIGS);

async function publishTrack(trackId) {
  const baseConfig = TRACK_CONFIGS[trackId];
  const cfg = listeningOnly ? {
    ...baseConfig,
    cloudFolder: 'mandario/listening/' + trackId,
    checkpointPath: 'tmp/listening-' + cloud + '-' + trackId + '-uploads.json',
  } : baseConfig;
  mkdirSync(path.dirname(cfg.checkpointPath), { recursive: true });

  const manifest = JSON.parse(readFileSync(cfg.manifestPath, 'utf8'));
  const checkpoint = existsSync(cfg.checkpointPath)
    ? JSON.parse(readFileSync(cfg.checkpointPath, 'utf8'))
    : {};

  // Map each unique local filename -> local file path
  const uniqueFiles = new Map();
  const selectedEntries = Object.entries(manifest).filter(([cacheKey]) =>
    listeningOnly ? cacheKey.startsWith('dialogue:') : !cacheKey.startsWith('dialogue:'));
  for (const [, url] of selectedEntries) {
    if (typeof url !== 'string') continue;
    let filename = null;
    if (url.startsWith(cfg.localPrefix)) {
      filename = url.slice(cfg.localPrefix.length);
    } else if ((force || listeningOnly) && url.startsWith('https://res.cloudinary.com/')) {
      filename = path.basename(new URL(url).pathname);
    }
    if (filename) {
      const localPath = path.join(cfg.audioDir, filename);
      if (existsSync(localPath)) {
        uniqueFiles.set(filename, localPath);
      }
    }
  }

  const queue = force
    ? [...uniqueFiles.entries()]
    : [...uniqueFiles.entries()].filter(([filename]) => !checkpoint[filename]);
  console.log(
    JSON.stringify({
      trackId,
      manifestEntries: Object.keys(manifest).length,
      localFilesToSync: uniqueFiles.size,
      alreadyUploaded: uniqueFiles.size - queue.length,
      pendingUpload: queue.length,
    }),
  );

  let cursor = 0;
  let uploadedCount = 0;
  let failed = 0;

  async function worker() {
    while (cursor < queue.length) {
      const [filename, localPath] = queue[cursor++];
      const stem = filename.replace(/\.mp3$/i, '');
      const publicId = `${cfg.cloudFolder}/${stem}`;

      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          const timestamp = Math.floor(Date.now() / 1000);
          const params = {
            ...(listeningOnly ? { asset_folder: cfg.cloudFolder } : {}),
            ...(force ? { invalidate: 'true' } : {}),
            overwrite: force ? 'true' : 'false',
            public_id: publicId,
            timestamp: String(timestamp),
            unique_filename: 'false',
          };
          const canonical = Object.entries(params)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([k, v]) => `${k}=${v}`)
            .join('&');
          const signature = createHash('sha1').update(canonical + secret).digest('hex');

          const form = new FormData();
          for (const [k, v] of Object.entries({ ...params, api_key: key, signature })) {
            form.set(k, v);
          }
          form.set('file', new Blob([readFileSync(localPath)], { type: 'audio/mpeg' }), filename);

          const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/video/upload`, {
            method: 'POST',
            body: form,
            signal: AbortSignal.timeout(60000),
          });
          const data = await res.json();
          if (!res.ok || !data.secure_url) {
            throw new Error(`Upload ${res.status}: ${data.error?.message ?? 'no secure_url'}`);
          }

          checkpoint[filename] = data.secure_url;
          uploadedCount++;
          if (uploadedCount % 100 === 0 || uploadedCount === queue.length) {
            writeFileSync(cfg.checkpointPath, JSON.stringify(checkpoint));
            console.log(`[${trackId}] Uploaded ${uploadedCount}/${queue.length} new clips...`);
          }
          break;
        } catch (error) {
          if (attempt === 3) {
            failed++;
            console.error(`[${trackId}] FAILED ${filename}:`, error instanceof Error ? error.message : error);
          } else {
            await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
          }
        }
      }
    }
  }

  await Promise.all(Array.from({ length: 10 }, worker));
  writeFileSync(cfg.checkpointPath, JSON.stringify(checkpoint));

  if (failed > 0) {
    throw new Error(`[${trackId}] ${failed} uploads failed; re-run script to resume from checkpoint.`);
  }

  // Rewrite manifest entries to Cloudinary HTTPS CDN URLs
  let rewritten = 0;
  const updatedManifest = {};
  const selectedKeys = new Set(selectedEntries.map(([cacheKey]) => cacheKey));
  for (const [k, url] of Object.entries(manifest)) {
    if (!selectedKeys.has(k)) { updatedManifest[k] = url; continue; }
    if (typeof url === 'string') {
      let filename = null;
      if (url.startsWith(cfg.localPrefix)) {
        filename = url.slice(cfg.localPrefix.length);
      } else if ((force || listeningOnly) && url.startsWith('https://res.cloudinary.com/')) {
        filename = path.basename(new URL(url).pathname);
      }
      if (filename && checkpoint[filename]) {
        updatedManifest[k] = checkpoint[filename];
        rewritten++;
        continue;
      }
    }
    updatedManifest[k] = url;
  }

  writeFileSync(cfg.manifestPath, JSON.stringify(updatedManifest, null, 2) + '\n', 'utf8');
  console.log(
    JSON.stringify({
      trackId,
      complete: true,
      newlyUploaded: uploadedCount,
      rewrittenManifestEntries: rewritten,
      totalManifestEntries: Object.keys(updatedManifest).length,
    }),
  );
}

for (const trackId of trackIds) {
  await publishTrack(trackId);
}
