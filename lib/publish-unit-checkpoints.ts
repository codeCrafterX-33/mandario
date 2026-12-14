import { Prisma, type PrismaClient } from "../generated/prisma/client";
import type { CourseTrackId } from "./chinese-course-types";
import { getHskCheckpointCategory, hskUnitCheckpoints, type HskUnitCheckpoint } from "./hsk-unit-checkpoints";

type CheckpointStore = Pick<PrismaClient, "examCategory" | "exam" | "question">;

// Keep course provenance, raw scripts and authoring fields out of Question.
function storedQuestions(checkpoint: HskUnitCheckpoint) {
  return checkpoint.questions.map((q, index) => ({
    id: `${checkpoint.slug}:q${String(index + 1).padStart(2, "0")}`,
    section: q.section,
    questionText: q.questionText,
    pinyin: q.pinyin,
    englishTranslation: q.englishTranslation,
    audioUrl: q.audioUrl,
    optionA: q.optionA,
    optionB: q.optionB,
    optionC: q.optionC,
    optionD: q.optionD,
    optionE: "",
    optionF: "",
    presentation: q.presentation ? (q.presentation as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
    correctAnswer: q.correctAnswer,
    explanation: q.explanation,
  }));
}

export async function syncUnitCheckpoints(
  db: CheckpointStore,
  requestedTrack: CourseTrackId | null,
  mode: "sync" | "insert-missing",
): Promise<number> {
  const checkpoints = hskUnitCheckpoints.filter(cp => !requestedTrack || `hsk-${cp.hskLevel}` === requestedTrack);
  for (const cp of checkpoints) {
    if (cp.categorySlug !== getHskCheckpointCategory(cp.hskLevel).slug) {
      throw new Error(`Checkpoint category does not match its HSK level: ${cp.slug}`);
    }
    if (cp.questions.length !== 12 || cp.questions.some(q => q.section === "LISTENING" && !q.audioUrl)) {
      throw new Error(`Incomplete checkpoint or missing listening audio: ${cp.slug}`);
    }
  }

  const categories = new Map<string, { id: string }>();
  let count = 0;
  for (const cp of checkpoints) {
    const categoryData = getHskCheckpointCategory(cp.hskLevel);
    const fields = {
      title: cp.title,
      price: cp.price,
      duration: cp.duration,
      questionCount: cp.questions.length,
      subjects: cp.subjects,
      hskLevel: cp.hskLevel,
      examType: cp.examType,
      allowPinyinToggle: cp.allowPinyinToggle,
    };
    const questions = storedQuestions(cp);

    // Initial release and seed: a nested create makes a complete booklet visible
    // atomically. Re-running never changes an existing exam or its questions.
    if (mode === "insert-missing") {
      if (await db.exam.findUnique({ where: { slug: cp.slug }, select: { id: true } })) continue;
      await db.exam.create({
        data: {
          ...fields,
          slug: cp.slug,
          category: { connectOrCreate: { where: { slug: categoryData.slug }, create: categoryData } },
          questions: { create: questions },
        },
        select: { id: true },
      });
      count++;
      continue;
    }

    let category = categories.get(categoryData.slug);
    if (!category) {
      category = await db.examCategory.upsert({
        where: { slug: categoryData.slug }, create: categoryData, update: {}, select: { id: true },
      });
      categories.set(categoryData.slug, category);
    }
    const exam = await db.exam.upsert({
      where: { slug: cp.slug },
      create: { ...fields, slug: cp.slug, categoryId: category.id },
      update: { ...fields, categoryId: category.id },
      select: { id: true },
    });
    for (const { id, ...question } of questions) {
      await db.question.upsert({
        where: { id },
        create: { ...question, id, examId: exam.id },
        update: { ...question, examId: exam.id },
      });
    }
    await db.question.deleteMany({
      where: { examId: exam.id, id: { notIn: questions.map(q => q.id) } },
    });
    count++;
  }
  return count;
}
