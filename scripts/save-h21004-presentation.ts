import { config } from "dotenv";
import { readFile, writeFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { PrismaClient, Prisma } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { mapStoredQuestions, storedQuestionSelect, type StoredQuestion } from "../lib/exam-questions";

config({ path: [".env.local", ".env"], quiet: true });
const manifestUrl = new URL("../content/exams/h21004/paper.json", import.meta.url);
const manifest = JSON.parse(await readFile(manifestUrl, "utf8"));
const localRows: StoredQuestion[] = manifest.questions.map((q: { id: string; section: StoredQuestion["section"]; questionText: string; options: string[]; correctAnswer: StoredQuestion["correctAnswer"]; explanation: string; presentation: unknown }) => ({
  ...q, pinyin: null, englishTranslation: null, audioUrl: null,
  optionA: q.options[0], optionB: q.options[1], optionC: q.options[2] ?? "", optionD: q.options[3] ?? "", optionE: q.options[4] ?? "", optionF: q.options[5] ?? "",
}));
const normalized = mapStoredQuestions(localRows);
for (const q of manifest.questions) {
  const native = normalized.find(item => item.databaseId === q.id);
  if (native?.presentation) q.presentation = native.presentation;
}
const nextManifest = JSON.stringify(manifest, null, 2);
const digest = createHash("sha256").update(nextManifest).digest("hex");
if (!process.argv.includes("--apply")) {
  console.log("Prepared native H21004 presentation for questions 21–60. No database or file changes.");
  if (process.argv.includes("--write-manifest")) { await writeFile(manifestUrl, nextManifest); console.log("Saved native presentation in the local manifest only."); }
} else {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL required");
  const url = new URL(process.env.DATABASE_URL);
  if (["prefer", "require", "verify-ca"].includes(url.searchParams.get("sslmode") ?? "")) url.searchParams.set("sslmode", "verify-full");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.toString() }) });
  try {
    const exam = await db.exam.findUniqueOrThrow({ where: { slug: "hsk-2-h21004" }, include: { questions: { select: storedQuestionSelect }, _count: { select: { attempts: true } } } });
    if (exam.questions.length !== 60) throw new Error("Expected the imported 60-question H21004 paper.");
    // Fail closed if the source options or answer ordering differ. Never replace snapshot/answer data.
    for (const expected of localRows) {
      const actual = exam.questions.find(q => q.id === expected.id);
      if (!actual || actual.correctAnswer !== expected.correctAnswer || ["optionA", "optionB", "optionC", "optionD", "optionE", "optionF"].some(key => actual[key as keyof typeof actual] !== expected[key as keyof StoredQuestion])) throw new Error(`Source answer/options differ: ${expected.id}`);
    }
    const backup = await mkdtemp(path.join(tmpdir(), "mandario-h21004-presentation-"));
    await writeFile(path.join(backup, "before.json"), JSON.stringify({ examId: exam.id, paperConfig: exam.paperConfig, questions: exam.questions.map(q => ({ id: q.id, presentation: q.presentation })) }));
    const changes = manifest.questions.filter((q: { presentation: { number: number } }) => q.presentation.number >= 21);
    await db.$transaction(async tx => {
      for (const q of changes) await tx.question.update({ where: { id: q.id, examId: exam.id }, data: { presentation: q.presentation as Prisma.InputJsonValue } });
      await tx.exam.update({ where: { id: exam.id }, data: { paperConfig: { ...(exam.paperConfig as Record<string, Prisma.InputJsonValue>), sourceDigest: digest } } });
      await tx.auditLog.create({ data: { action: "HSK_PAPER_PRESENTATION_UPDATED", resourceType: "Exam", resourceId: exam.id, source: "SYSTEM", outcome: "SUCCESS", summary: "Native text and pinyin presentation for H21004 questions 21–60; answers, options and attempt snapshots preserved.", metadata: { count: changes.length, sourceDigest: digest } } });
    }, { maxWait: 30000, timeout: 60000 });
    await writeFile(manifestUrl, nextManifest);
    console.log(JSON.stringify({ updatedPresentations: changes.length, existingAttempts: exam._count.attempts, attemptSnapshotsUnchanged: true, backup }));
  } finally { await db.$disconnect(); }
}
