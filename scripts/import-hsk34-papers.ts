import { config } from "dotenv";
import { access, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { AnswerOption, QuestionSection } from "../generated/prisma/enums";
import { Prisma } from "../generated/prisma/client";
import { HSK34_PAPER_CODES, hsk34PaperSlug, type Hsk34PaperCode } from "../lib/hsk34-paper-codes";
import { resolveExamMedia } from "../lib/exam-media";
import { paperDuration, parsePaperConfig, parseQuestionPresentation } from "../lib/hsk-paper";

config({ path: [".env.local", ".env"], quiet: true });
const requested = process.argv.indexOf("--code");
const requestedLevel = process.argv.indexOf("--level");
const codes: readonly Hsk34PaperCode[] = HSK34_PAPER_CODES.filter(code =>
  (requested < 0 || code === process.argv[requested + 1]) &&
  (requestedLevel < 0 || code[1] === process.argv[requestedLevel + 1]));
if (codes.length === 0) throw new Error("Unknown HSK 3/4 paper code");
const sourceMap = JSON.parse(await readFile(new URL("../docs/hsk134-audit/hsk34-source-map.json", import.meta.url), "utf8")) as Array<{ code: string; level: number; answers: string[] }>;

for (const code of codes) {
  const raw = await readFile(new URL(`../content/exams/${code.toLowerCase()}/paper.json`, import.meta.url), "utf8");
  const paper = JSON.parse(raw) as Record<string, unknown>;
  const level = Number(code[1]);
  const questionCount = level === 3 ? 70 : 85;
  const slug = hsk34PaperSlug(code);
  const timing = parsePaperConfig(paper.paperConfig);
  const source = sourceMap.find(row => row.code === code);
  if (!source || source.level !== level || source.answers.length !== questionCount || paper.code !== code || paper.slug !== slug ||
    typeof paper.title !== "string" || !paper.title.includes("Listening and Reading Practice") ||
    !timing || timing.code !== code || timing.audioUrl !== `/api/exam-media/${slug}/listening.mp3` ||
    timing.transferSeconds !== 300 || timing.readingSeconds !== (level === 3 ? 1800 : 2400) || timing.writingSeconds !== undefined ||
    !Array.isArray(paper.questions) || paper.questions.length !== questionCount) throw new Error(`Invalid ${code} paper`);
  const questions = paper.questions as Array<Record<string, unknown>>;
  for (const [i, q] of questions.entries()) {
    const n = i + 1;
    const section = n <= (level === 3 ? 40 : 45) ? QuestionSection.LISTENING : QuestionSection.READING;
    const presentation = parseQuestionPresentation(q.presentation);
    const options = q.options;
    const expectedKey = source.answers[i];
    const expectedAnswer = level === 4 && n >= 56 && n <= 65 ? String.fromCharCode(65 + (options as string[]).indexOf(expectedKey)) :
      expectedKey === "√" ? "A" : expectedKey === "×" ? "B" : expectedKey;
    if (q.id !== `${code.toLowerCase()}-q${String(n).padStart(2, "0")}` || q.section !== section ||
      typeof q.questionText !== "string" || !q.questionText ||
      !presentation || presentation.number !== n || !presentation.imageUrls?.length ||
      !presentation.imageUrls.every(url => url.startsWith(`/api/exam-media/${slug}/${section.toLowerCase()}-page-`)) ||
      !Array.isArray(options) || options.length < 2 || options.length > 6 ||
      !options.every(value => typeof value === "string" && value.trim()) || new Set(options).size !== options.length ||
      q.correctAnswer !== expectedAnswer || !Object.values(AnswerOption).includes(q.correctAnswer as AnswerOption) ||
      !(options as string[])[expectedAnswer.charCodeAt(0) - 65] || typeof q.explanation !== "string") throw new Error(`Invalid ${code} Q${n}`);
    for (const url of presentation.imageUrls) {
      const asset = resolveExamMedia(slug, url.split("/").pop()!);
      if (!asset || asset.isReading !== (section === QuestionSection.READING)) throw new Error(`Unsafe ${code} media ${url}`);
      await access(asset.filename);
    }
  }
  const audio = resolveExamMedia(slug, "listening.mp3");
  if (!audio) throw new Error(`Missing ${code} audio registration`);
  await access(audio.filename);
  if (!process.argv.includes("--apply")) {
    console.log(`${code}: validated ${questionCount} answers, original pages and audio`);
    continue;
  }
  const digest = createHash("sha256").update(raw).digest("hex");
  const { prismadb: db } = await import("../lib/prismadb");
  try {
    const result = await db.$transaction(async tx => {
      const existing = await tx.exam.findUnique({ where: { slug }, select: { id: true, paperConfig: true, _count: { select: { questions: true } } } });
      if (existing) {
        if ((existing.paperConfig as Record<string, unknown> | null)?.sourceDigest === digest && existing._count.questions === questionCount) return { imported: false, id: existing.id };
        if (process.argv.includes("--refresh-unattempted") && existing._count.questions === questionCount &&
          await tx.examAttempt.count({ where: { examId: existing.id } }) === 0) {
          const current = await tx.question.findMany({ where: { examId: existing.id }, select: { id: true, correctAnswer: true, section: true } });
          const byId = new Map(current.map(q => [q.id, q]));
          if (questions.some(q => byId.get(q.id as string)?.correctAnswer !== q.correctAnswer || byId.get(q.id as string)?.section !== q.section)) {
            throw new Error(`${code} question identities or answers changed; refusing refresh`);
          }
          const cases = questions.map(q => Prisma.sql`WHEN ${q.id as string} THEN ${JSON.stringify(q.presentation)}::jsonb`);
          const updated = await tx.$executeRaw(Prisma.sql`UPDATE "questions" SET "presentation" = CASE "id" ${Prisma.join(cases, " ")} ELSE "presentation" END WHERE "examId" = ${existing.id}`);
          if (updated !== questionCount) throw new Error(`${code} refresh touched ${updated}/${questionCount} questions`);
          await tx.exam.update({ where: { id: existing.id }, data: { paperConfig: { ...timing, sourceDigest: digest } } });
          await tx.auditLog.create({ data: { action: "HSK_PAPER_MEDIA_CORRECTED", resourceType: "Exam", resourceId: existing.id,
            source: "SYSTEM", outcome: "SUCCESS", summary: `Corrected question page mapping for ${code} before learner attempts.`,
            metadata: { code, sourceDigest: digest } } });
          return { imported: false, refreshed: true, id: existing.id };
        }
        throw new Error(`${code} already exists with different data; refusing overwrite`);
      }
      const category = await tx.examCategory.upsert({ where: { slug: "hsk-3-4" }, update: {}, create: {
        name: "HSK 3–4 Intermediate", slug: "hsk-3-4", description: "Intermediate HSK exams and practice.", hskLevel: 3,
      } });
      const exam = await tx.exam.create({ data: {
        title: paper.title as string, slug, categoryId: category.id, price: 0, hskLevel: level,
        examType: "HSK_MOCK", duration: Math.ceil(paperDuration(timing) / 60), questionCount,
        subjects: ["Listening", "Reading"], allowPinyinToggle: false,
        paperConfig: { ...timing, sourceDigest: digest },
      } });
      const base = Date.now();
      await tx.question.createMany({ data: questions.map((q, i) => {
        const options = q.options as string[];
        return {
          id: q.id as string, examId: exam.id, section: q.section as QuestionSection,
          questionText: q.questionText as string, optionA: options[0], optionB: options[1],
          optionC: options[2] ?? "", optionD: options[3] ?? "", optionE: options[4] ?? "", optionF: options[5] ?? "",
          correctAnswer: q.correctAnswer as AnswerOption, explanation: q.explanation as string,
          presentation: q.presentation as Prisma.InputJsonValue, createdAt: new Date(base + i),
        };
      }) });
      await tx.auditLog.create({ data: { action: "HSK_PAPER_IMPORTED", resourceType: "Exam", resourceId: exam.id,
        source: "SYSTEM", outcome: "SUCCESS", summary: `Imported ${code}: ${questionCount} listening and reading practice questions.`,
        metadata: { code, questionCount, sourceDigest: digest } } });
      return { imported: true, id: exam.id };
    }, { maxWait: 30000, timeout: 60000 });
    console.log(JSON.stringify({ code, ...result, questionCount }));
  } finally { await db.$disconnect(); }
}
