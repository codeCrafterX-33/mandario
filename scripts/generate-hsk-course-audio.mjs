/**
 * Generate studio neural Mandarin MP3s for Mandario course tracks.
 *
 * Multi-provider workflow:
 * 1. Gemini 3.8 TTS via Google AI Studio / Gemini API (`gemini`, Free or Paid tier):
 *    - female: `Fola` (override with `GEMINI_TTS_FEMALE_VOICE`)
 *    - male:   `Puck` (override with `GEMINI_TTS_MALE_VOICE`)
 *    - model:  `gemini-3.8-flash-tts` (override with `GEMINI_TTS_MODEL`)
 *    Set `GEMINI_API_KEY`.
 * 2. Official Azure AI Speech REST API (`azure`, commercially licensed DragonHD):
 *    - female: `zh-CN-Xiaochen:DragonHDLatestNeural`
 *    - male:   `zh-CN-Yunfan:DragonHDLatestNeural`
 *    Set `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION` (e.g. `southeastasia`).
 * 3. Local `edge-tts` fallback (`edge`):
 *    - female: `zh-CN-XiaoxiaoNeural`
 *    - male:   `zh-CN-YunxiNeural`
 *
 * Usage:
 *   node --env-file=.env.local scripts/generate-hsk-course-audio.mjs --track=hsk-3 --provider=gemini
 *   node --env-file=.env.local scripts/generate-hsk-course-audio.mjs --provider=azure
 *   node --env-file=.env.local scripts/generate-hsk-course-audio.mjs --track=elementary-1 --provider=azure --force
 */

import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const ROOT = path.resolve(import.meta.dirname, "..");

const TRACK_CONFIGS = {
  ...Object.fromEntries(["hsk-5", "hsk-6"].map(trackId => {
    const trackSlug = trackId.replace("-", "");
    return [trackId, {
      lessonsDir: path.join(ROOT, "content", "course", trackId, "lessons"),
      manifestPath: path.join(ROOT, "content", "course", trackId, "audio-manifest.json"),
      outDir: path.join(ROOT, "public", "audio", trackId),
      publicPrefix: `/audio/${trackId}/`,
      filePrefix: `${trackSlug}-`,
      checkpointPath: path.join(ROOT, "tmp", `azure-dragonhd-${trackSlug}-checkpoint.json`),
    }];
  })),
  "hsk-4": {
    isolatedPronunciations: { "得": "de 2", "等": "deng 3", "干": "gan 4", "倒": "dao 4", "重": "zhong 4", "转": "zhuan 3", "行": "xing 2" },
    lessonsDir: path.join(ROOT, "content", "course", "hsk-4", "lessons"),
    manifestPath: path.join(ROOT, "content", "course", "hsk-4", "audio-manifest.json"),
    outDir: path.join(ROOT, "public", "audio", "hsk-4"),
    publicPrefix: "/audio/hsk-4/", filePrefix: "hsk4-",
    checkpointPath: path.join(ROOT, "tmp", "azure-dragonhd-hsk4-checkpoint.json"),
  },
  "hsk-3": {
    isolatedPronunciations: { "过": "guo 4", "还": "huan 2", "为": "wei 4", "种": "zhong 3", "发": "fa 1", "差": "cha 4" },
    lessonsDir: path.join(ROOT, "content", "course", "hsk-3", "lessons"),
    manifestPath: path.join(ROOT, "content", "course", "hsk-3", "audio-manifest.json"),
    outDir: path.join(ROOT, "public", "audio", "hsk-3"),
    publicPrefix: "/audio/hsk-3/", filePrefix: "hsk3-",
    checkpointPath: path.join(ROOT, "tmp", "azure-dragonhd-hsk3-checkpoint.json"),
  },
  "hsk-2": {
    lessonsDir: path.join(ROOT, "content", "course", "hsk-2", "lessons"),
    manifestPath: path.join(ROOT, "content", "course", "hsk-2", "audio-manifest.json"),
    outDir: path.join(ROOT, "public", "audio", "hsk-2"),
    publicPrefix: "/audio/hsk-2/", filePrefix: "hsk2-",
    checkpointPath: path.join(ROOT, "tmp", "azure-dragonhd-hsk2-checkpoint.json"),
  },
  "hsk-1": {
    lessonsDir: path.join(ROOT, "content", "course", "hsk-1", "lessons"),
    manifestPath: path.join(ROOT, "content", "course", "hsk-1", "audio-manifest.json"),
    outDir: path.join(ROOT, "public", "audio", "hsk-1"),
    publicPrefix: "/audio/hsk-1/",
    filePrefix: "hsk1-",
    checkpointPath: path.join(ROOT, "tmp", "azure-dragonhd-hsk1-checkpoint.json"),
  },
  "elementary-1": {
    lessonsDir: path.join(ROOT, "content", "course", "elementary-1", "lessons"),
    manifestPath: path.join(ROOT, "content", "course", "elementary-1", "audio-manifest.json"),
    outDir: path.join(ROOT, "public", "audio", "course"),
    publicPrefix: "/audio/course/",
    filePrefix: "",
    checkpointPath: path.join(ROOT, "tmp", "azure-dragonhd-elementary1-checkpoint.json"),
  },
};

const AZURE_VOICES = {
  female: "zh-CN-Xiaochen:DragonHDLatestNeural",
  male: "zh-CN-Yunfan:DragonHDLatestNeural",
};
const GEMINI_VOICES = {
  female: process.env.GEMINI_TTS_FEMALE_VOICE || "Fola",
  male: process.env.GEMINI_TTS_MALE_VOICE || "Puck",
};
const GEMINI_TTS_MODEL = process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-tts";
const GEMINI_TTS_STYLE =
  process.env.GEMINI_TTS_STYLE ||
  "Speak clearly in standard Mandarin Chinese at a calm, learner-friendly teaching pace.";
const EDGE_VOICES = {
  female: "zh-CN-XiaoxiaoNeural",
  male: "zh-CN-YunxiNeural",
};
const EDGE_RATE = "-8%";
const CONCURRENCY = 4;

export function collectTrackClips(trackId = "hsk-1") {
  const cfg = TRACK_CONFIGS[trackId];
  if (!cfg) {
    throw new Error(`Unknown track "${trackId}". Expected one of: ${Object.keys(TRACK_CONFIGS).join(", ")}`);
  }

  const clips = new Map();
  const add = (text, role = "female") => {
    if (typeof text !== "string") return;
    const clean = text.trim();
    if (!clean) return;
    clips.set(`${role}:${clean}`, { role, text: clean });
  };

  const lessonFiles = fs
    .readdirSync(cfg.lessonsDir)
    .filter((f) => /^lesson-\d+\.json$/.test(f))
    .sort();

  for (const file of lessonFiles) {
    const data = JSON.parse(fs.readFileSync(path.join(cfg.lessonsDir, file), "utf8"));

    for (const word of data.words ?? []) {
      add(word.hanzi, "female");
      if (word.example?.zh) add(word.example.zh, "female");
    }

    const phonetics = data.phonetics ?? {};
    for (const item of phonetics.items ?? []) {
      add(item.chinese, "female");
    }
    add(phonetics.tipAudioText, "female");

    for (const point of data.grammar ?? []) {
      for (const ex of point.examples ?? []) {
        add(ex.zh, "female");
      }
    }

    for (const ch of data.characters ?? []) {
      add(ch.hanzi, "female");
    }

    for (const phrase of data.phrases ?? []) {
      add(phrase.chinese, "female");
    }

    // The playground can speak every combination, not just its initial choice.
    if (data.pattern?.zhTemplate) {
      let sentences = [data.pattern.zhTemplate];
      for (const slot of data.pattern.slots ?? []) {
        sentences = sentences.flatMap((sentence) => slot.options.map((option) =>
          sentence.replaceAll(`{${slot.id}}`, option.zh),
        ));
      }
      sentences.forEach((sentence) => add(sentence, "female"));
    }

    for (const builder of data.builders ?? []) {
      const tokens = builder.tokens ?? [];
      for (const order of [builder.answerOrder, ...(builder.acceptedOrders ?? [])]) {
        if (Array.isArray(order) && tokens.length) {
          add(order.map((i) => tokens[i]?.zh ?? "").join(""), "female");
        }
      }
      for (const alt of builder.acceptedTexts ?? []) {
        add(alt, "female");
      }
    }

    for (const ex of data.exercises ?? []) {
      add(ex.audioText, "female");
      add(ex.speakerLine, "female");
      if (ex.kind === "fill-blank" && Array.isArray(ex.options)) {
        const ans = ex.options[ex.answer ?? 0];
        if (ans?.text) {
          add(`${ex.sentenceBefore ?? ""}${ans.text}${ex.sentenceAfter ?? ""}`, "female");
        }
      }
    }

    const texts = data.texts;
    if (Array.isArray(texts) && texts.length > 0) {
      for (const block of texts) {
        (block.lines ?? []).forEach((line, idx) => {
          add(line.chinese, idx % 2 === 1 ? "male" : "female");
        });
      }
    } else {
      (data.dialogue ?? []).forEach((line, idx) => {
        add(line.chinese, idx % 2 === 1 ? "male" : "female");
      });
    }
  }

  const unitCheckpointsPath = path.join(cfg.lessonsDir, "..", "unit-checkpoints.json");
  if (fs.existsSync(unitCheckpointsPath)) {
    for (const checkpoint of JSON.parse(fs.readFileSync(unitCheckpointsPath, "utf8"))) {
      for (const question of checkpoint.questions) add(question.audioText, "female");
    }
  }

  return Array.from(clips.values()).sort((a, b) =>
    `${a.role}:${a.text}`.localeCompare(`${b.role}:${b.text}`),
  );
}

export function collectHsk1Clips() {
  return collectTrackClips("hsk-1");
}

function clipFilename(role, text, filePrefix = "hsk1-") {
  const digest = createHash("sha1").update(`${role}:${text}`, "utf8").digest("hex").slice(0, 12);
  return `${filePrefix}${role === "male" ? "m" : "f"}-${digest}.mp3`;
}

function escapeXml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatSsmlText(text) {
  const parts = text.split(/\s*\/\s*/).filter(Boolean);
  if (parts.length > 1) {
    return parts.map((p) => escapeXml(p)).join('<break time="350ms"/>');
  }
  return escapeXml(text);
}

const ISOLATED_PRONUNCIATIONS = { "你": "ni 3", "我": "wo 3", "得": "de 5", "过": "guo 5", "长": "chang 2", "着": "zhe 5", "只": "zhi 3", "地": "de 5", "教": "jiao 1", "啊": "a 5" };

function getIsolatedPronunciation(text, trackId) {
  return TRACK_CONFIGS[trackId]?.isolatedPronunciations?.[text] ?? ISOLATED_PRONUNCIATIONS[text];
}

export function buildAzureSsml(voice, text, trackId = "hsk-1") {
  const pronunciation = getIsolatedPronunciation(text, trackId);
  const inner = pronunciation
    ? `<break time="120ms"/><phoneme alphabet="sapi" ph="${pronunciation}">${escapeXml(text)}</phoneme><break time="180ms"/>`
    : formatSsmlText(text);
  // DragonHD supports phonemes and breaks, but not <prosody>. Keep isolated
  // pronunciation predictable rather than asking for conversational variation.
  const parameters = pronunciation ? ' parameters="temperature=0.3"' : "";
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="zh-CN"><voice name="${escapeXml(voice)}"${parameters}>${inner}</voice></speak>`;
}

async function withRetries(fn, label, maxAttempts = 5) {
  let lastErr;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < maxAttempts) {
        const msg = err instanceof Error ? err.message : String(err);
        const delayMs = msg.includes("HTTP 429") ? 3000 * attempt : 1000 * attempt;
        await sleep(delayMs);
      }
    }
  }
  throw new Error(`${label} failed after ${maxAttempts} attempts: ${lastErr?.message ?? lastErr}`);
}

async function synthesizeWithAzure({ voice, text, outPath, key, region, trackId, naturalMastering = false }) {
  const ssml = buildAzureSsml(voice, text, trackId);
  const url = `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`;

  const buf = await withRetries(async () => {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "riff-48khz-16bit-mono-pcm",
        "User-Agent": "mandario-hsk-audio",
      },
      body: ssml,
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`HTTP ${res.status}: ${detail.slice(0, 200)}`);
    }
    return Buffer.from(await res.arrayBuffer());
  }, `azure(${text})`);

  const wavPath = `${outPath}.wav`;
  fs.writeFileSync(wavPath, buf);
  try {
    await encodeCleanMp3(wavPath, outPath, naturalMastering, Boolean(getIsolatedPronunciation(text, trackId)));
  } finally {
    if (fs.existsSync(wavPath)) fs.unlinkSync(wavPath);
  }
}

export function buildGeminiTtsRequest({
  voice = GEMINI_VOICES.female,
  turns,
  text,
  model = GEMINI_TTS_MODEL,
  style = GEMINI_TTS_STYLE,
}) {
  return {
    model,
    input: [
      {
        type: "user_input",
        content: turns ? turns.map(([speaker, line]) => ({
          type: "text", text: line, annotations: [{ type: "speech_metadata", speaker, style }],
        })) : [
          {
            type: "text",
            text,
            annotations: [
              {
                type: "speech_metadata",
                style,
              },
            ],
          },
        ],
      },
    ],
    response_format: { type: "audio" },
    generation_config: {
      speech_config: turns ? voice : [{ voice }],
    },
    store: false,
  };
}

export function extractGeminiAudioBase64(interaction) {
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  let audioData = null;
  for (const step of steps) {
    if (step?.type !== "model_output" || !Array.isArray(step.content)) continue;
    for (const part of step.content) {
      if (part?.type === "audio" && typeof part.data === "string" && part.data.length > 0) {
        audioData = part.data;
      }
    }
  }
  return audioData;
}

async function synthesizeWithGemini({ voice, text, outPath, apiKey, model = GEMINI_TTS_MODEL }) {
  const payload = buildGeminiTtsRequest({ voice, text, model });
  const url = "https://generativelanguage.googleapis.com/v1beta/interactions";

  const audioBase64 = await withRetries(async () => {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "x-goog-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`HTTP ${res.status}: ${detail.slice(0, 200)}`);
    }
    const json = await res.json();
    const b64 = extractGeminiAudioBase64(json);
    if (!b64) {
      throw new Error(`Gemini TTS response contained no audio payload for "${text}"`);
    }
    return b64;
  }, `gemini(${text})`);

  const wavPath = `${outPath}.wav`;
  fs.writeFileSync(wavPath, Buffer.from(audioBase64, "base64"));
  try {
    // Gemini 3.8 TTS already follows the learner-friendly teaching pace style
    // instruction, so keep natural tempo while matching 48 kHz mono 192k MP3 loudness.
    await encodeCleanMp3(wavPath, outPath, true, true);
  } finally {
    if (fs.existsSync(wavPath)) fs.unlinkSync(wavPath);
  }
}

async function synthesizeWithEdge({ voice, text, outPath, edgeBin }) {
  await withRetries(async () => {
    await execFileAsync(
      edgeBin,
      ["--voice", voice, `--rate=${EDGE_RATE}`, "--text", text, "--write-media", outPath],
      { timeout: 30_000 },
    );
  }, `edge-tts(${text})`);
  const tmpPath = `${outPath}.tmp.mp3`;
  await encodeCleanMp3(outPath, tmpPath);
  fs.renameSync(tmpPath, outPath);
}

async function encodeCleanMp3(inputPath, outputPath, naturalMastering = false, isolatedPronunciation = false) {
  await execFileAsync(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-i",
      inputPath,
      "-af",
      naturalMastering ? `${isolatedPronunciation ? "" : "atempo=0.8,"}loudnorm=I=-16:TP=-2:LRA=11` : "loudnorm=I=-16:TP=-1.5:LRA=11,acompressor=threshold=-20dB:ratio=2.5:attack=10:release=80:makeup=4dB,volume=5.5dB,alimiter=limit=0.96:attack=3:release=50",
      "-codec:a",
      "libmp3lame",
      "-b:a",
      naturalMastering ? "192k" : "128k",
      "-ar",
      "48000",
      "-ac",
      "1",
      outputPath,
    ],
    { timeout: 30_000 },
  );
}

function parseCliArgs(argv) {
  let force = false;
  let freshCheckpoint = false;
  let providerOverride = null;
  let trackId = "hsk-1";
  const texts = [];
  for (const arg of argv) {
    if (arg === "--force") force = true;
    else if (arg === "--fresh-checkpoint") freshCheckpoint = true;
    else if (arg.startsWith("--provider=")) providerOverride = arg.slice("--provider=".length);
    else if (arg.startsWith("--track=")) trackId = arg.slice("--track=".length);
    else if (arg.startsWith("--text=")) texts.push(arg.slice("--text=".length));
  }
  return { force, freshCheckpoint, providerOverride, trackId, texts };
}

async function main() {
  const { force, freshCheckpoint, providerOverride, trackId, texts } = parseCliArgs(process.argv.slice(2));
  const cfg = TRACK_CONFIGS[trackId];
  if (!cfg) {
    throw new Error(`Unknown track "${trackId}". Expected one of: ${Object.keys(TRACK_CONFIGS).join(", ")}`);
  }

  const azureKey = process.env.AZURE_SPEECH_KEY?.trim() ?? "";
  const azureRegion = process.env.AZURE_SPEECH_REGION?.trim() ?? "";
  const hasAzure = Boolean(azureKey && azureRegion);
  const geminiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  const hasGemini = Boolean(geminiKey);

  const provider = providerOverride ?? (hasAzure ? "azure" : hasGemini ? "gemini" : "edge");
  if (provider !== "azure" && provider !== "gemini" && provider !== "edge") {
    throw new Error(`Unsupported provider "${provider}". Use --provider=gemini, --provider=azure, or --provider=edge.`);
  }
  if (provider === "azure" && !hasAzure) {
    throw new Error("Azure provider requested, but AZURE_SPEECH_KEY and AZURE_SPEECH_REGION are not set.");
  }
  if (provider === "gemini" && !hasGemini) {
    throw new Error("Gemini provider requested, but GEMINI_API_KEY is not set.");
  }

  const edgeBin = process.env.EDGE_TTS_BIN || "edge-tts";

  fs.mkdirSync(cfg.outDir, { recursive: true });
  fs.mkdirSync(path.dirname(cfg.checkpointPath), { recursive: true });

  const checkpoint =
    !freshCheckpoint && fs.existsSync(cfg.checkpointPath)
      ? JSON.parse(fs.readFileSync(cfg.checkpointPath, "utf8"))
      : {};

  // Learner-paced HD clips use a new namespace: old CDN URLs remain valid for rollback,
  // and resumable publishing cannot accidentally reuse the previous recordings.
  const naturalMastering = provider === "azure";
  const trackSlug = trackId === "elementary-1" ? "course" : trackId.replace("-", "");
  const generationVersion =
    provider === "gemini"
      ? `gemini-tts-v1:${GEMINI_TTS_MODEL}`
      : naturalMastering
        ? "dragonhd-learner-v4"
        : "dragonhd-v2";
  const filePrefix =
    provider === "gemini"
      ? `${trackSlug}-gem1-`
      : naturalMastering
        ? `${trackSlug}-hd4-`
        : cfg.filePrefix;

  const allClips = collectTrackClips(trackId);
  for (const text of texts) {
    if (!allClips.some(clip => clip.text === text)) throw new Error(`No clip found for requested text: ${text}`);
  }
  const clips = texts.length ? allClips.filter(clip => texts.includes(clip.text)) : allClips;
  const existingManifest = fs.existsSync(cfg.manifestPath)
    ? JSON.parse(fs.readFileSync(cfg.manifestPath, "utf8")) : {};
  // Targeted runs retain every unselected reference; full runs retain Listening Lab.
  const manifest = Object.fromEntries(
    Object.entries(existingManifest).filter(([key]) => texts.length > 0 || key.startsWith("dialogue:")),
  );
  const toGenerate = [];
  let reused = 0;

  for (const clip of clips) {
    const isolatedPronunciation = naturalMastering && Boolean(getIsolatedPronunciation(clip.text, trackId));
    const clipVersion = isolatedPronunciation ? "dragonhd-phoneme-v5" : generationVersion;
    const prefix = isolatedPronunciation ? `${trackId === "elementary-1" ? "course" : trackId.replace("-", "")}-hd5-` : filePrefix;
    const filename = clipFilename(clip.role, clip.text, prefix);
    const outPath = path.join(cfg.outDir, filename);
    const publicUrl = `${cfg.publicPrefix}${filename}`;
    const key = `${clip.role}:${clip.text}`;
    const publishedUrl = existingManifest[key];
    if (!force && publishedUrl?.startsWith("https://res.cloudinary.com/") &&
        publishedUrl.endsWith(`/${filename}`)) {
      manifest[key] = publishedUrl;
      reused++;
      continue;
    }
    manifest[key] = publicUrl;

    const hasFile = fs.existsSync(outPath) && fs.statSync(outPath).size > 200;
    const isUpgraded = provider === "azure" || provider === "gemini" ? checkpoint[filename] === clipVersion : true;

    if (hasFile && (!force || isUpgraded)) {
      reused++;
    } else {
      toGenerate.push({ ...clip, key, filename, outPath, clipVersion, isolatedPronunciation });
    }
  }

  let generated = 0;
  let cursor = 0;

  async function worker() {
    while (cursor < toGenerate.length) {
      const idx = cursor++;
      const item = toGenerate[idx];
      const voiceMap = provider === "gemini" ? GEMINI_VOICES : provider === "azure" ? AZURE_VOICES : EDGE_VOICES;
      const voice = voiceMap[item.role] ?? voiceMap.female;
      const previousHdFilename = clipFilename(item.role, item.text, trackId === "hsk-1" ? "hsk1-hd3-" : cfg.filePrefix);
      const previousHdPath = path.join(cfg.outDir, previousHdFilename);
      const hasPreviousHd = trackId === "hsk-1" || checkpoint[previousHdFilename] === "dragonhd-v2";
      if (provider === "gemini") {
        await synthesizeWithGemini({
          voice,
          text: item.text,
          outPath: item.outPath,
          apiKey: geminiKey,
          model: GEMINI_TTS_MODEL,
        });
      } else if (naturalMastering && !item.isolatedPronunciation && hasPreviousHd && fs.existsSync(previousHdPath)) {
        // Reuse the original HD voice recording; atempo slows speech without
        // lowering pitch, preserving Mandarin tone contours and avoiding a new
        // synthesis request solely to change teaching pace.
        await encodeCleanMp3(previousHdPath, item.outPath, true);
      } else if (provider === "azure") {
        await synthesizeWithAzure({
          voice,
          text: item.text,
          outPath: item.outPath,
          key: azureKey,
          region: azureRegion,
          trackId,
          naturalMastering,
        });
      } else {
        await synthesizeWithEdge({
          voice,
          text: item.text,
          outPath: item.outPath,
          edgeBin,
        });
      }
      if (!fs.existsSync(item.outPath) || fs.statSync(item.outPath).size <= 200) {
        throw new Error(`Generated empty audio for ${item.key}`);
      }
      if (provider === "azure" || provider === "gemini") {
        checkpoint[item.filename] = item.clipVersion;
      }
      generated++;
      if (generated % 50 === 0 && (provider === "azure" || provider === "gemini")) {
        fs.writeFileSync(cfg.checkpointPath, JSON.stringify(checkpoint), "utf8");
      }
      if (generated % 100 === 0 || generated === toGenerate.length) {
        console.log(`[${trackId}] Generated ${generated}/${toGenerate.length}...`);
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, Math.max(1, toGenerate.length)) }, () => worker()),
  );

  if (provider === "azure" || provider === "gemini") {
    fs.writeFileSync(cfg.checkpointPath, JSON.stringify(checkpoint), "utf8");
  }

  const sortedManifest = Object.fromEntries(
    Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)),
  );
  fs.writeFileSync(cfg.manifestPath, JSON.stringify(sortedManifest, null, 2) + "\n", "utf8");
  console.log(
    `Done (${provider}, ${trackId}): ${generated} generated, ${reused} reused. Manifest has ${Object.keys(sortedManifest).length} entries.`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
