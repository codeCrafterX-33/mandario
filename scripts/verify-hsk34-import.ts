import { config } from "dotenv";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";

config({ path: [".env.local", ".env"], quiet: true });
const rows = JSON.parse(await readFile("docs/hsk134-audit/hsk34-source-map.json", "utf8")) as Array<{ code: string; level: number }>;
const slugs = rows.map(row => `hsk-${row.level}-${row.code.toLowerCase()}`);
const { prismadb: db } = await import("../lib/prismadb");
try {
  const exams = await db.exam.findMany({ where: { slug: { in: slugs } }, select: {
    slug: true, hskLevel: true, questionCount: true, paperConfig: true,
    _count: { select: { questions: true, attempts: true } },
  } });
  const bad: string[] = [];
  for (const row of rows) {
    const exam = exams.find(item => item.slug === `hsk-${row.level}-${row.code.toLowerCase()}`);
    const raw = await readFile(`content/exams/${row.code.toLowerCase()}/paper.json`);
    const digest = createHash("sha256").update(raw).digest("hex");
    if (!exam || exam._count.questions !== (row.level === 3 ? 70 : 85) || exam.questionCount !== exam._count.questions ||
      (exam.paperConfig as Record<string, unknown> | null)?.sourceDigest !== digest) bad.push(row.code);
  }
  const samples = await db.question.findMany({ where: { id: { in: ["h30000-q01", "h31001-q01", "h40000-q01", "h41001-q56"] } },
    select: { id: true, presentation: true } });
  const result = {
    hsk3: exams.filter(item => item.hskLevel === 3).length,
    hsk4: exams.filter(item => item.hskLevel === 4).length,
    questions: exams.reduce((total, item) => total + item._count.questions, 0),
    attempts: exams.reduce((total, item) => total + item._count.attempts, 0),
    bad,
    samples: samples.map(item => ({ id: item.id, imageUrls: (item.presentation as Record<string, unknown> | null)?.imageUrls })),
  };
  console.log(JSON.stringify(result));
  if (result.hsk3 !== 25 || result.hsk4 !== 24 || result.questions !== 3790 || bad.length) process.exitCode = 1;
} finally { await db.$disconnect(); }
