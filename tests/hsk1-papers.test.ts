import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { HSK1_PAPER_CODES } from "../lib/hsk1-paper-codes";
import { validateHsk1PaperManifest } from "../lib/hsk1-paper-manifest";
import { resolveExamMedia } from "../lib/exam-media";

const sourceMap = JSON.parse(readFileSync("docs/hsk134-audit/hsk1-source-map.json", "utf8")) as
  { code: string; answers: string }[];

test("every published HSK 1 paper retains its 40 source answers and playable media files", () => {
  assert.equal(sourceMap.length, HSK1_PAPER_CODES.length);
  for (const code of HSK1_PAPER_CODES) {
    const source = sourceMap.find(row => row.code === code);
    assert.ok(source, `Missing source map for ${code}`);
    assert.equal([...source.answers].length, 40);
    const raw = JSON.parse(readFileSync(path.join("content/exams", code.toLowerCase(), "paper.json"), "utf8"));
    const paper = validateHsk1PaperManifest(raw, code);
    const actual = paper.questions.map(q => q.correctAnswer === "A" && q.options[0] === "√ True" ? "√" :
      q.correctAnswer === "B" && q.options[0] === "√ True" ? "×" : q.correctAnswer).join("");
    assert.equal(actual, source.answers, `${code} answer bank changed`);
    for (const question of paper.questions) {
      for (const url of question.presentation.imageUrls ?? []) {
        const media = resolveExamMedia(paper.slug, url.split("/").at(-1)!);
        assert.ok(media && existsSync(media.filename), `${code} missing ${url}`);
        assert.equal(media.isReading, question.section === "READING", `${code} wrong phase for ${url}`);
      }
    }
    const audio = resolveExamMedia(paper.slug, "listening.mp3");
    assert.ok(audio && existsSync(audio.filename), `${code} missing audio`);
  }
});
