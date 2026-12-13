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
  const request = buildGeminiTtsRequest({
    model,
    turns: episode.lines,
    voice: [{ speaker: 'Lin', voice: 'Fola' }, { speaker: 'Chen', voice: 'Puck' }],
    style: 'Speak natural standard Mandarin at a calm, clear learner-friendly conversational pace. Briefly pause between speakers. Read only the supplied dialogue.',
  });
  let boundary = 0;
  for (const scene of episode.episodes?.slice(0, -1) ?? []) {
    boundary += scene.turns;
    request.input[0].content[boundary].annotations[0].style += ' Pause for two seconds before starting this new scene.';
  }
  return request;
}

export function buildWordRequest(words, model) {
  if (!LISTENING_TTS_MODELS.includes(model)) throw new Error('Unsupported model.');
  if (!Array.isArray(words) || !words.length || words.length > 40) throw new Error('Expected 1–40 vocabulary items.');
  const request = buildGeminiTtsRequest({ model, voice: 'Fola', text: '' });
  request.input[0].content = words.map(({ hanzi, pinyin }) => {
    if (typeof hanzi !== 'string' || !/^(?=.*\p{Script=Han})[\p{Script=Han}…]+$/u.test(hanzi) ||
        typeof pinyin !== 'string' || !/^(?=.*\p{Script=Latin})[\p{Script=Latin}\p{M} …'/]+$/u.test(pinyin)) {
      throw new Error('Invalid word or pronunciation for ' + hanzi);
    }
    const style = 'Read this Mandarin vocabulary item once in isolation, clearly and naturally. ' +
      'Use the pronunciation ' + pinyin + '. Leave one second of silence after the item. Read only the Chinese.';
    return { type: 'text', text: hanzi, annotations: [{ type: 'speech_metadata', style }] };
  });
  return request;
}

function checkpoint(state) {
  writeFileSync(statePath + '.tmp', JSON.stringify(state, null, 2) + '\n');
  renameSync(statePath + '.tmp', statePath);
}

// One take can contain up to four adjacent advanced episodes. Keep the original
// lesson IDs and turn counts for transcript alignment and replay cuts.
export function advancedTake(id) {
  const match = /^hsk([56])-(\d{2})(?:-(\d{2}))?$/.exec(id);
  if (!match) throw new Error('Expected an advanced batch such as hsk5-01-02.');
  const [, level, first, last = first] = match;
  const count = Number(last) - Number(first) + 1;
  if (count < 1 || count > 4) throw new Error('Expected one to four consecutive lessons.');
  const lines = [];
  const episodes = [];
  for (let i = 0; i < count; i++) {
    const number = String(Number(first) + i).padStart(2, '0');
    const file = `content/course/hsk-${level}/lessons/lesson-${number}.json`;
    const lesson = JSON.parse(readFileSync(file, 'utf8'));
    const turns = lesson.texts.flatMap(block => block.lines.map((line, index) => {
      if (!line.chinese?.trim()) throw new Error('Empty turn in ' + lesson.slug);
      return [index % 2 ? 'Chen' : 'Lin', line.chinese.trim()];
    }));
    if (!turns.length) throw new Error('Empty lesson ' + lesson.slug);
    episodes.push({ id: lesson.slug + '-lab', turns: turns.length });
    lines.push(...turns);
  }
  return { lines, episodes };
}

function readDraft(id, lessons) {
  const contentPath = ['content/listening/' + id + '.json', 'content/listening/drafts/' + id + '.json'].find(existsSync);
  if (!contentPath) throw new Error('Unknown episode: ' + id);
  const episode = JSON.parse(readFileSync(contentPath, 'utf8'));
  const validation = validateListeningDraft(episode, lessons);
  if (validation.errors.length) throw new Error(id + ': ' + validation.errors.join(' '));
  for (const warning of validation.warnings) console.warn(id + ': ' + warning);
  return episode;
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
  const advanced = args.includes('--advanced');
  const vocabulary = args.includes('--words');
  if (advanced && vocabulary) throw new Error('Select either advanced conversations or vocabulary.');
  const lessons = advanced || vocabulary ? [] : loadListeningLessons();
  // A single writer owns quota accounting and take publication. A crashed lock must be reviewed, never auto-deleted.
  const lockPath = statePath + '.lock';
  const lock = dryRun ? null : openSync(lockPath, 'wx');
  try {
  const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : { requests: [], completed: {} };

  for (const id of ids) {
    if (!/^[a-z0-9-]+$/.test(id)) throw new Error('Invalid episode identifier.');
    if (vocabulary && !/^words-\d{3}(-\d+)?$/.test(id)) throw new Error('Expected a vocabulary batch ID.');
    const episode = vocabulary ? { words: JSON.parse(readFileSync('tmp/listening/words/' + id + '.json', 'utf8')) }
      : advanced ? advancedTake(id) : readDraft(id, lessons);
    const request = vocabulary ? buildWordRequest(episode.words, model) : buildListeningRequest(episode, model);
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
    writeFileSync(output + '.json', JSON.stringify({
      episodeId: id, episodes: episode.episodes, words: episode.words, revision, hash, model,
      createdAt: new Date().toISOString(), request,
    }, null, 2) + '\n');
    checkpoint(state);
    console.log(id + ': recorded with ' + model);
  }
  } finally { if (lock !== null) { closeSync(lock); unlinkSync(lockPath); } }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
