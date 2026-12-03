/**
 * Generate studio neural Mandarin MP3s for Mandario HSK lessons.
 *
 * Dual-provider workflow using the same Microsoft Neural voices:
 * - female: `zh-CN-XiaoxiaoNeural` (words, phonetics, grammar, phrases, Speaker A)
 * - male:   `zh-CN-YunxiNeural`    (Speaker B in two-person dialogues)
 *
 * Providers:
 * 1. Official Azure AI Speech REST API (`azure`, commercially licensed):
 *    Set `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION` (e.g. `eastus`).
 *    To regenerate all clips with commercially licensed audio before launch:
 *      AZURE_SPEECH_KEY=... AZURE_SPEECH_REGION=eastus node scripts/generate-hsk-course-audio.mjs --force
 * 2. Local `edge-tts` fallback (`edge`):
 *    Used automatically when Azure credentials are not set.
 *    Override binary path via `EDGE_TTS_BIN` if installed in a venv.
 *
 * Outputs compact mono MP3 files to `public/audio/hsk-1/` and updates
 * `content/course/hsk-1/audio-manifest.json`.
 */

import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const ROOT = path.resolve(import.meta.dirname, "..");
const LESSONS_DIR = path.join(ROOT, "content", "course", "hsk-1", "lessons");
const MANIFEST_PATH = path.join(ROOT, "content", "course", "hsk-1", "audio-manifest.json");
const OUT_DIR = path.join(ROOT, "public", "audio", "hsk-1");

const AZURE_VOICES = {
  female: "zh-CN-Xiaochen:DragonHDLatestNeural",
  male: "zh-CN-Yunfan:DragonHDLatestNeural",
};
const EDGE_VOICES = {
  female: "zh-CN-XiaoxiaoNeural",
  male: "zh-CN-YunxiNeural",
};
const EDGE_RATE = "-8%";
const CONCURRENCY = 3;

export function collectHsk1Clips() {
  const clips = new Map();
  const add = (text, role = "female") => {
    if (typeof text !== "string") return;
    const clean = text.trim();
    if (!clean) return;
    clips.set(`${role}:${clean}`, { role, text: clean });
  };

  const lessonFiles = fs
    .readdirSync(LESSONS_DIR)
    .filter((f) => /^lesson-\d+\.json$/.test(f))
    .sort();

  for (const file of lessonFiles) {
    const data = JSON.parse(fs.readFileSync(path.join(LESSONS_DIR, file), "utf8"));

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

  return Array.from(clips.values()).sort((a, b) =>
    `${a.role}:${a.text}`.localeCompare(`${b.role}:${b.text}`),
  );
}

function clipFilename(role, text) {
  const digest = createHash("sha1").update(`${role}:${text}`, "utf8").digest("hex").slice(0, 12);
  return `hsk1-${role === "male" ? "m" : "f"}-${digest}.mp3`;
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

function isShortIsolatedWord(text) {
  if (/[。！？，?!,/]/.test(text)) return false;
  const cjk = text.match(/[\u4e00-\u9fff]/g) ?? [];
  return cjk.length > 0 && cjk.length <= 4;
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

async function synthesizeWithAzure({ voice, text, outPath, key, region }) {
  const inner = formatSsmlText(text);
  const body = isShortIsolatedWord(text) ? `<prosody rate="-4%">${inner}</prosody>` : inner;
  const ssml = `<speak version="1.0" xml:lang="zh-CN"><voice name="${voice}">${body}</voice></speak>`;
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
    await encodeCleanMp3(wavPath, outPath);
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

async function encodeCleanMp3(inputPath, outputPath) {
  await execFileAsync(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-i",
      inputPath,
      "-af",
      "loudnorm=I=-16:TP=-1.5:LRA=11,acompressor=threshold=-20dB:ratio=2.5:attack=10:release=80:makeup=4dB,volume=5.5dB,alimiter=limit=0.96:attack=3:release=50",
      "-codec:a",
      "libmp3lame",
      "-b:a",
      "128k",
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
  let providerOverride = null;
  for (const arg of argv) {
    if (arg === "--force") force = true;
    else if (arg.startsWith("--provider=")) providerOverride = arg.slice("--provider=".length);
  }
  return { force, providerOverride };
}

async function main() {
  const { force, providerOverride } = parseCliArgs(process.argv.slice(2));
  const azureKey = process.env.AZURE_SPEECH_KEY?.trim() ?? "";
  const azureRegion = process.env.AZURE_SPEECH_REGION?.trim() ?? "";
  const hasAzure = Boolean(azureKey && azureRegion);

  const provider = providerOverride ?? (hasAzure ? "azure" : "edge");
  if (provider !== "azure" && provider !== "edge") {
    throw new Error(`Unsupported provider "${provider}". Use --provider=azure or --provider=edge.`);
  }
  if (provider === "azure" && !hasAzure) {
    throw new Error("Azure provider requested, but AZURE_SPEECH_KEY and AZURE_SPEECH_REGION are not set.");
  }

  const edgeBin = process.env.EDGE_TTS_BIN || "edge-tts";

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const clips = collectHsk1Clips();
  const manifest = {};
  const toGenerate = [];
  let reused = 0;

  for (const clip of clips) {
    const filename = clipFilename(clip.role, clip.text);
    const outPath = path.join(OUT_DIR, filename);
    const publicUrl = `/audio/hsk-1/${filename}`;
    const key = `${clip.role}:${clip.text}`;
    manifest[key] = publicUrl;

    if (!force && fs.existsSync(outPath) && fs.statSync(outPath).size > 200) {
      reused++;
    } else {
      toGenerate.push({ ...clip, key, outPath });
    }
  }

  let generated = 0;
  let cursor = 0;

  async function worker() {
    while (cursor < toGenerate.length) {
      const idx = cursor++;
      const item = toGenerate[idx];
      const voiceMap = provider === "azure" ? AZURE_VOICES : EDGE_VOICES;
      const voice = voiceMap[item.role] ?? voiceMap.female;
      if (provider === "azure") {
        await synthesizeWithAzure({
          voice,
          text: item.text,
          outPath: item.outPath,
          key: azureKey,
          region: azureRegion,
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
      generated++;
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, Math.max(1, toGenerate.length)) }, () => worker()),
  );

  const sortedManifest = Object.fromEntries(
    Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)),
  );
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(sortedManifest, null, 2) + "\n", "utf8");
  console.log(
    `Done (${provider}): ${generated} generated, ${reused} reused. Manifest has ${Object.keys(sortedManifest).length} entries.`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
