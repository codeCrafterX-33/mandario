import { existsSync, readFileSync, writeFileSync, mkdirSync, renameSync, openSync, closeSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { validateListeningDraft, loadListeningLessons } from './validate-listening-draft.mjs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { buildGeminiTtsRequest, extractGeminiAudioBase64 } from './generate-hsk-course-audio.mjs';

export const LISTENING_TTS_MODELS = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts'];
const statePath = 'tmp/listening/generation-checkpoint.json';
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

export function pacificQuotaDay(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

export function buildListeningRequest(episode, model) {
  if (!LISTENING_TTS_MODELS.includes(model)) throw new Error('Only the two configured free-tier TTS models are supported.');
  return buildGeminiTtsRequest({
    model,
    turns: episode.lines,
    voice: [{ speaker: 'Lin', voice: 'Fola' }, { speaker: 'Chen', voice: 'Puck' }],
    style: 'Speak natural standard Mandarin at a calm, clear learner-friendly conversational pace. Briefly pause between speakers. Read only the supplied dialogue.',
  });
}

function checkpoint(state) {
  writeFileSync(statePath + '.tmp', JSON.stringify(state, null, 2) + '\n');
  renameSync(statePath + '.tmp', statePath);
}

async function main() {
  const args = process.argv.slice(2);
  const model = args.find(arg => arg.startsWith('--model='))?.slice(8) ?? LISTENING_TTS_MODELS[0];
  const ids = args.filter(arg => !arg.startsWith('--'));
  if (!ids.length) throw new Error('Pass one or more episode identifiers.');
  const dryRun = args.includes('--dry-run');
  const revision = args.find(a => a.startsWith('--revision='))?.slice(11);
  if (!revision || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(revision)) throw new Error('Pass a unique --revision=name for a preserved take.');
  if (!dryRun && !process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is required.');
  if (!LISTENING_TTS_MODELS.includes(model)) throw new Error('Unsupported model.');
  if (!dryRun) mkdirSync('tmp/listening', { recursive: true });
  const lessons = loadListeningLessons();
  // A single writer owns quota accounting and take publication. A crashed lock must be reviewed, never auto-deleted.
  const lockPath = statePath + '.lock';
  const lock = dryRun ? null : openSync(lockPath, 'wx');
  try {
  const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : { requests: [], completed: {} };

  for (const id of ids) {
    if (!/^[a-z0-9-]+$/.test(id)) throw new Error('Invalid episode identifier.');
    const contentPath = ['content/listening/' + id + '.json', 'content/listening/drafts/' + id + '.json'].find(existsSync);
    if (!contentPath) throw new Error('Unknown episode: ' + id);
    const episode = JSON.parse(readFileSync(contentPath, 'utf8'));
    const validation = validateListeningDraft(episode, lessons);
    if (validation.errors.length) throw new Error(id + ': ' + validation.errors.join(' '));
    for (const warning of validation.warnings) console.warn(id + ': ' + warning);
    const request = buildListeningRequest(episode, model);
    const hash = createHash('sha256').update(JSON.stringify(request)).digest('hex');
    const key = id + '/' + revision;
    const output = 'tmp/listening/takes/' + key + '.wav';
    if (dryRun) { console.log(JSON.stringify({ id, revision, model, output, requestHash: hash, networkRequests: 0 })); continue; }
    mkdirSync(path.dirname(output), { recursive: true });
    if (existsSync(output) && state.completed[key]?.hash === hash) {
      console.log(id + ': recording already exists; skipped');
      continue;
    }
    if (existsSync(output)) throw new Error('A different recording already exists for ' + id + '. Review it before regenerating.');
    const today = pacificQuotaDay();
    const used = state.requests.filter(item => item.model === model && item.day === today).length;
    if (used >= 10) throw new Error('Free daily request budget reached for ' + model + '. Resume after the quota resets.');
    const last = state.requests.at(-1);
    if (last) await pause(Math.max(0, 22000 - (Date.now() - last.time)));
    // Count attempts before dispatch so crashes or rejected requests cannot hide quota usage.
    state.requests.push({ model, day: pacificQuotaDay(), time: Date.now(), episode: id });
    checkpoint(state);
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify(request), signal: AbortSignal.timeout(180000),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new Error('Gemini stopped at ' + id + ': HTTP ' + response.status + ' ' + (body?.error?.status ?? '') +
        (response.status === 429 ? '. Free quota reached; checkpoint saved.' : ''));
    }
    const audio = extractGeminiAudioBase64(await response.json());
    if (!audio) throw new Error('No recording returned for ' + id);
    writeFileSync(output + '.tmp', Buffer.from(audio, 'base64'));
    renameSync(output + '.tmp', output);
    state.completed[key] = { hash, model, output };
    writeFileSync(output + '.json', JSON.stringify({ episodeId: id, revision, hash, model, createdAt: new Date().toISOString(), request }, null, 2) + '\n');
    checkpoint(state);
    console.log(id + ': recorded with ' + model);
  }
  } finally { if (lock !== null) { closeSync(lock); unlinkSync(lockPath); } }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
