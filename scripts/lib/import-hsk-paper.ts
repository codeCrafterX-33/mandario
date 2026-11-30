import { config } from "dotenv";
import { readFile, access } from "node:fs/promises";
import { createHash } from "node:crypto";
import { Prisma } from "../../generated/prisma/client";
import { paperDuration } from "../../lib/hsk-paper";
import { validateHskPaperManifest } from "../../lib/hsk-paper-manifest";
import { resolveExamMedia } from "../../lib/exam-media";

export async function importHskPaper(code: "h21004" | "h20901") {
  config({ path: [".env.local", ".env"], quiet: true });
  const raw = await readFile(new URL(`../../content/exams/${code}/paper.json`, import.meta.url), "utf8");
  const paper = validateHskPaperManifest(JSON.parse(raw), code);
  const timing = paper.paperConfig;
  for (const q of paper.questions) {
    for (const url of [q.presentation.imageUrl, ...(q.presentation.optionImages ?? [])].filter((s): s is string => Boolean(s))) {
      const asset = resolveExamMedia(paper.slug, url.split("/").pop()!);
      if (!asset) throw new Error(`Unsupported media URL: ${url}`);
      await access(asset.filename);
    }
  }
  const audio = resolveExamMedia(paper.slug, "listening.mp3");
  if (!audio) throw new Error("Unsupported listening source");
  await access(audio.filename);
  if (!process.argv.includes("--apply")) {
    console.log(`Validated ${paper.code}: 60 questions, picture assets, six-option answers, listening audio. No database writes. Use --apply to import free for signed-in users.`);
    return;
  }
  const digest = createHash("sha256").update(raw).digest("hex");
  // Load the shared client only after .env.local has been resolved.
  const { prismadb: db } = await import("../../lib/prismadb");
  try {
    const result = await db.$transaction(async tx => {
      const existing = await tx.exam.findUnique({ where: { slug: paper.slug }, select: { id: true, paperConfig: true, _count: { select: { questions: true } } } });
      if (existing) {
        if ((existing.paperConfig as Record<string, unknown> | null)?.sourceDigest === digest && existing._count.questions === 60) return { id: existing.id, imported: false };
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
        title: paper.title, slug: paper.slug, categoryId: category.id, price: 0, hskLevel: 2, examType: "HSK_MOCK",
        duration: Math.ceil(paperDuration(timing) / 60), questionCount: 60, subjects: ["Listening", "Reading"], allowPinyinToggle: false,
        paperConfig: { ...timing, sourceDigest: digest },
      } });
      const base = Date.now();
      await tx.question.createMany({ data: paper.questions.map((q, i) => ({
        id: q.id, examId: exam.id, section: q.section, questionText: q.questionText,
        optionA: q.options[0], optionB: q.options[1], optionC: q.options[2] ?? "", optionD: q.options[3] ?? "", optionE: q.options[4] ?? "", optionF: q.options[5] ?? "",
        correctAnswer: q.correctAnswer, explanation: q.explanation, presentation: q.presentation as unknown as Prisma.InputJsonValue,
        createdAt: new Date(base + i),
      })) });
      await tx.auditLog.create({ data: { action: "HSK_PAPER_IMPORTED", resourceType: "Exam", resourceId: exam.id, source: "SYSTEM", outcome: "SUCCESS", summary: `Imported ${paper.code}: 60 questions, free for signed-in users.`, metadata: { code: paper.code, questionCount: 60, sourceDigest: digest } } });
      return { id: exam.id, imported: true };
    }, { maxWait: 30000, timeout: 60000 });
    console.log(JSON.stringify({ ...result, questions: 60, free: true }));
  } finally { await db.$disconnect(); }
}
