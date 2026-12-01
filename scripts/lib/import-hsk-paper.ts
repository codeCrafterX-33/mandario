import { config } from "dotenv";
import { readFile, access } from "node:fs/promises";
import { createHash } from "node:crypto";
import { Prisma } from "../../generated/prisma/client";
import { parsePaperConfig, paperDuration, withOneHourPaperDuration } from "../../lib/hsk-paper";
import { validateHskPaperManifest } from "../../lib/hsk-paper-manifest";
import { resolveExamMedia } from "../../lib/exam-media";
import type { Hsk2PaperCode } from "../../lib/hsk2-paper-codes";
import { HSK1_PAPER_CODES, type Hsk1PaperCode } from "../../lib/hsk1-paper-codes";
import { validateHsk1PaperManifest } from "../../lib/hsk1-paper-manifest";

export async function importHskPaper(code: Hsk1PaperCode | Hsk2PaperCode) {
  config({ path: [".env.local", ".env"], quiet: true });
  const raw = await readFile(new URL(`../../content/exams/${code.toLowerCase()}/paper.json`, import.meta.url), "utf8");
  const isHsk1 = HSK1_PAPER_CODES.some(candidate => candidate === code);
  const sourcePaper = isHsk1 ? validateHsk1PaperManifest(JSON.parse(raw), code as Hsk1PaperCode) : validateHskPaperManifest(JSON.parse(raw), code as Hsk2PaperCode);
  const paper = { ...sourcePaper, paperConfig: isHsk1 ? sourcePaper.paperConfig : withOneHourPaperDuration(sourcePaper.paperConfig) };
  const timing = paper.paperConfig;
  const questionCount = isHsk1 ? 40 : 60;
  const duration = Math.ceil(paperDuration(timing) / 60);
  for (const q of paper.questions) {
    for (const url of [q.presentation.imageUrl, ...(q.presentation.imageUrls ?? []), ...(q.presentation.optionImages ?? [])].filter((s): s is string => Boolean(s))) {
      const asset = resolveExamMedia(paper.slug, url.split("/").pop()!);
      if (!asset) throw new Error(`Unsupported media URL: ${url}`);
      if (asset.isReading !== (q.section === "READING")) throw new Error(`Wrong-phase media URL: ${url}`);
      await access(asset.filename);
    }
  }
  const audio = resolveExamMedia(paper.slug, "listening.mp3");
  if (!audio) throw new Error("Unsupported listening source");
  await access(audio.filename);
  if (!process.argv.includes("--apply")) {
    console.log(`Validated ${paper.code}: ${questionCount} questions, source-page assets, answer key, and listening audio. No database writes. Use --apply to import free for signed-in users.`);
    return;
  }
  const digest = createHash("sha256").update(raw).digest("hex");
  // Load the shared client only after .env.local has been resolved.
  const { prismadb: db } = await import("../../lib/prismadb");
  try {
    const result = await db.$transaction(async tx => {
      const existing = await tx.exam.findUnique({ where: { slug: paper.slug }, select: { id: true, duration: true, paperConfig: true, _count: { select: { questions: true } } } });
      if (existing) {
        if ((existing.paperConfig as Record<string, unknown> | null)?.sourceDigest === digest && existing._count.questions === questionCount) {
          const previousTiming = parsePaperConfig(existing.paperConfig);
          const timerUpdated = existing.duration !== duration || !previousTiming ||
            previousTiming.code !== timing.code || previousTiming.audioUrl !== timing.audioUrl ||
            previousTiming.listeningSeconds !== timing.listeningSeconds ||
            previousTiming.transferSeconds !== timing.transferSeconds ||
            previousTiming.readingSeconds !== timing.readingSeconds;
          if (timerUpdated) {
            await tx.exam.update({ where: { id: existing.id }, data: { paperConfig: { ...timing, sourceDigest: digest }, duration } });
            await tx.auditLog.create({ data: {
              action: "HSK_PAPER_TIMER_UPDATED", resourceType: "Exam", resourceId: existing.id,
              source: "SYSTEM", outcome: "SUCCESS",
              summary: `Set ${paper.code} to a ${duration}-minute paper timer without changing its questions or attempts.`,
              metadata: { sourceDigest: digest, previousExamDurationMinutes: existing.duration, previousPaperSeconds: previousTiming ? paperDuration(previousTiming) : null, paperSeconds: paperDuration(timing) },
            } });
          }
          return { id: existing.id, imported: false, timerUpdated };
        }
        // Retain the existing H21004 pre-attempt correction command. New papers
        // are create-only: a different source must never overwrite an exam.
        if (code !== "h21004" || !process.argv.includes("--refresh-unattempted") || existing._count.questions !== 60 || await tx.examAttempt.count({ where: { examId: existing.id } })) throw new Error("Paper already exists with different data or attempts. Refusing to change it.");
        for (const q of paper.questions) await tx.question.update({ where: { id: q.id, examId: existing.id }, data: {
          optionA: q.options[0], optionB: q.options[1], optionC: q.options[2] ?? "", optionD: q.options[3] ?? "", optionE: q.options[4] ?? "", optionF: q.options[5] ?? "", explanation: q.explanation,
        } });
        await tx.exam.update({ where: { id: existing.id }, data: { paperConfig: { ...timing, sourceDigest: digest }, duration: Math.ceil(paperDuration(timing) / 60) } });
        await tx.auditLog.create({ data: { action: "HSK_PAPER_CORRECTED", resourceType: "Exam", resourceId: existing.id, source: "SYSTEM", outcome: "SUCCESS", summary: `Completed ${paper.code} import corrections before any attempts.`, metadata: { sourceDigest: digest } } });
        return { id: existing.id, imported: false, correctedBeforeAttempts: true };
      }
      const category = await tx.examCategory.upsert({ where: { slug: "hsk-1-2" }, update: {}, create: { name: "HSK 1–2 Foundations", slug: "hsk-1-2", description: "Beginner HSK exams and skill practice.", hskLevel: 1 } });
      const exam = await tx.exam.create({ data: {
        title: paper.title, slug: paper.slug, categoryId: category.id, price: 0, hskLevel: isHsk1 ? 1 : 2, examType: "HSK_MOCK",
        duration, questionCount, subjects: ["Listening", "Reading"], allowPinyinToggle: false,
        paperConfig: { ...timing, sourceDigest: digest },
      } });
      const base = Date.now();
      await tx.question.createMany({ data: paper.questions.map((q, i) => ({
        id: q.id, examId: exam.id, section: q.section, questionText: q.questionText,
        optionA: q.options[0], optionB: q.options[1], optionC: q.options[2] ?? "", optionD: q.options[3] ?? "", optionE: q.options[4] ?? "", optionF: q.options[5] ?? "",
        correctAnswer: q.correctAnswer, explanation: q.explanation, presentation: q.presentation as unknown as Prisma.InputJsonValue,
        createdAt: new Date(base + i),
      })) });
      await tx.auditLog.create({ data: { action: "HSK_PAPER_IMPORTED", resourceType: "Exam", resourceId: exam.id, source: "SYSTEM", outcome: "SUCCESS", summary: `Imported ${paper.code}: ${questionCount} questions, free for signed-in users.`, metadata: { code: paper.code, questionCount, sourceDigest: digest } } });
      return { id: exam.id, imported: true };
    }, { maxWait: 30000, timeout: 60000 });
    console.log(JSON.stringify({ ...result, questions: questionCount, free: true }));
  } finally { await db.$disconnect(); }
}
