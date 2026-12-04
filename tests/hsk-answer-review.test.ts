import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import { HSK56_PAPER_CODES } from "../lib/hsk56-paper-codes";
import { answerReviewFor } from "../lib/hsk-answer-review";
import { mapStoredQuestions, type StoredQuestion } from "../lib/exam-questions";
import { scoreExamAttempt } from "../lib/exam-scoring";

test("every imported question has bilingual post-submission review", () => {
  let questions = 0, listening = 0, reading = 0, machine = 0;
  for (const folder of readdirSync(new URL('../content/exams/', import.meta.url), { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name)) {
    const paper = JSON.parse(readFileSync(new URL(`../content/exams/${folder}/paper.json`, import.meta.url), 'utf8'));
    if (!/^hsk-[1-6]-/.test(paper.slug)) continue;
    const stored: StoredQuestion[] = paper.questions.map((q: { options: string[] }) => ({ ...q,
      pinyin: null, englishTranslation: null, audioUrl: null,
      ...Object.fromEntries('ABCDEF'.split('').map((letter, i) => [`option${letter}`, q.options[i] ?? ''])),
    }));
    for (const q of scoreExamAttempt(mapStoredQuestions(stored), {}).questions) {
      const content = answerReviewFor(q);
      assert.ok(content, q.databaseId);
      assert.ok(content.guide.length > 20, q.databaseId);
      assert.ok(!content.transcriptPending, q.databaseId);
      assert.ok(content.units.some(u => u.role === (q.section === 'LISTENING' ? 'transcript' : 'passage')), q.databaseId);
      for (const unit of content.units) {
        assert.match(unit.chinese, /[\u4e00-\u9fff]/);
        assert.ok(unit.pinyin.trim());
        assert.match(unit.english, /[A-Za-z]/, `${q.databaseId}: ${unit.chinese}`);
      }
      questions++; if (q.section === 'LISTENING') listening++; else reading++;
      if (content.machineTranscript) machine++;
      for (const edited of [ { ...q, correctAnswer: (q.correctAnswer + 1) % q.options.length },
        { ...q, question: q.question + ' edited' }, { ...q, explanation: 'changed' },
        { ...q, presentation: { ...q.presentation!, imageUrls: ['/edited-image.webp'] } },
        { ...q, options: ['changed', ...q.options.slice(1)] } ]) {
        assert.equal(answerReviewFor(edited), undefined, q.databaseId);
      }
    }
  }
  const advanced5=HSK56_PAPER_CODES.filter(code=>code[1]==="5").length;
  const advanced6=HSK56_PAPER_CODES.filter(code=>code[1]==="6").length;
  assert.deepEqual({questions, listening, reading, machine}, {questions:6430+90*advanced5+100*advanced6, listening:3520+45*advanced5+50*advanced6, reading:2910+45*advanced5+50*advanced6, machine:105});
});

test("review dataset is connected only after result ownership and completion checks", () => {
  const results = readFileSync(new URL('../app/results/[attemptId]/page.tsx',import.meta.url),'utf8');
  assert.ok(results.includes('where: { id: attemptId, userId }'));
  assert.ok(results.indexOf('attempt.status === ExamAttemptStatus.IN_PROGRESS') < results.indexOf('answerReviewFor(q)'));
  for (const file of ['../lib/exam-questions.ts','../components/exam/ExamEngine.tsx','../app/exam/[slug]/attempt/page.tsx']) {
    assert.doesNotMatch(readFileSync(new URL(file,import.meta.url),'utf8'), /hsk-answer-review|hsk-answer-review|answerReviewFor/);
  }
});

test("HSK 4 ordering and scanned HSK 1 blanks retain complete source text", () => {
  const content = JSON.parse(readFileSync(new URL('../content/hsk-answer-review.json', import.meta.url), 'utf8'));
  const ordering = Object.entries(content).filter(([id]) => /^h4.*-q(?:5[6-9]|6[0-5])$/.test(id));
  assert.equal(ordering.length, 240);
  for (const [id, value] of ordering) {
    const item = value as { correctOrder: string; units: { role: string; chinese: string }[] };
    assert.match(item.correctOrder, /^(?:ABC|ACB|BAC|BCA|CAB|CBA)$/, id);
    assert.ok(item.units.some(u => u.role === 'completed'), id);
  }
  for (const code of ['h11224','h11225','h11226']) {
    for (let n = 36; n <= 40; n++) {
      const id = `${code}-q${n}`;
      const units = content[id].units as { role: string; chinese: string }[];
      assert.ok(units.some(u => u.role === 'passage' && /（\s*）/.test(u.chinese)), id);
      assert.ok(units.some(u => u.role === 'completed' && !/（\s*）/.test(u.chinese)), id);
    }
  }
  // Ordinary words containing 部分 must never be treated as a part heading.
  for (const [id, text] of [['h41111-q61', '把大部分都交给了妻子'], ['h41330-q63', '森林是大自然不可缺少的一部分'], ['h41332-q63', '前半部分像老虎头']]) {
    assert.ok(content[id].units.some((u: { role: string; chinese: string }) => u.role === 'passage' && u.chinese.includes(text)), id);
  }
  for (const [id, item] of Object.entries(content)) {
    const q = item as { section: string; units: { role: string; chinese: string }[] };
    for (const u of q.units) assert.doesNotMatch(u.chinese, /卷答案|听力考试现在结束/, id);
    if (/^h4/.test(id) && q.section === 'READING' && Number(id.split('-q')[1]) >= 66) {
      assert.ok(q.units.some(u => u.role === 'passage' && u.chinese.includes('★')), id);
    }
  }
});
