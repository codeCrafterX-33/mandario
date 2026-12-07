import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

for (const targeted of [true, false]) {
  test(`${targeted ? "targeted" : "full"} course audio generation preserves unrelated recordings`, () => {
    const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "mandario-audio-manifest-")));
    try {
      const script = path.join(root, "scripts/generate-hsk-course-audio.mjs");
      const course = path.join(root, "content/course/hsk-1");
      const audio = path.join(root, "public/audio/hsk-1");
      fs.mkdirSync(path.dirname(script), { recursive: true });
      fs.mkdirSync(path.join(course, "lessons"), { recursive: true });
      fs.mkdirSync(audio, { recursive: true });
      fs.copyFileSync(path.resolve("scripts/generate-hsk-course-audio.mjs"), script);
      fs.writeFileSync(path.join(course, "lessons/lesson-01.json"), JSON.stringify({
        words: [{ hanzi: "你好" }, { hanzi: "再见" }],
      }));
      const expectedUrls: Record<string, string> = {};
      for (const text of ["你好", "再见"]) {
        const key = `female:${text}`;
        const digest = createHash("sha1").update(key).digest("hex").slice(0, 12);
        const filename = `hsk1-f-${digest}.mp3`;
        fs.writeFileSync(path.join(audio, filename), Buffer.alloc(201));
        expectedUrls[key] = `/audio/hsk-1/${filename}`;
      }
      const existing = {
        "female:你好": "https://example.com/hello.mp3",
        "female:再见": "https://example.com/goodbye.mp3",
        "male:谢谢": "https://example.com/thanks.mp3",
        "dialogue:episode-1": "https://example.com/episode-1.mp3",
      };
      const manifestPath = path.join(course, "audio-manifest.json");
      fs.writeFileSync(manifestPath, JSON.stringify(existing));
      const output = execFileSync(process.execPath, [script, "--provider=edge", "--track=hsk-1",
        ...(targeted ? ["--text=你好"] : []),
      ], { encoding: "utf8", env: { ...process.env, EDGE_TTS_BIN: path.join(root, "no-synthesis-allowed") } });
      assert.match(output, /0 generated/);
      const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
      assert.deepEqual(manifest, targeted
        ? { ...existing, "female:你好": expectedUrls["female:你好"] }
        : { "dialogue:episode-1": existing["dialogue:episode-1"], ...expectedUrls });
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
}
