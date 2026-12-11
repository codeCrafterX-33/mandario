"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma } from "@/generated/prisma/client";
import {
  AnswerOption,
  ExamType,
  QuestionSection,
} from "@/generated/prisma/enums";
import { deleteUnreviewedVocabulary } from "@/lib/admin-vocabulary-retention";
import { requireAdmin } from "@/lib/admin-auth";
import {
  parseNonNegativePrice,
  runSerializedExamQuestionMutation,
  type ExamQuestionTxClient,
} from "@/lib/admin-exam-mutations";
import { AuditOutcome, AuditSource, writeAuditLog } from "@/lib/audit-log";
import { prismadb } from "@/lib/prismadb";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function requiredText(formData: FormData, key: string, max: number) {
  const value = String(formData.get(key) ?? "").trim();
  if (!value || value.length > max) throw new Error(`Invalid ${key}.`);
  return value;
}

function optionalText(formData: FormData, key: string, max: number) {
  const value = String(formData.get(key) ?? "").trim();
  if (value.length > max) throw new Error(`Invalid ${key}.`);
  return value || null;
}

function parseSubjects(formData: FormData) {
  const subjects = (optionalText(formData, "subjects", 500) ?? "Listening, Reading")
    .split(",").map(subject => subject.trim()).filter(Boolean);
  if (subjects.length > 10) throw new Error("Use at most 10 subjects.");
  return subjects;
}

function parseEnum<T extends string>(
  raw: FormDataEntryValue | null,
  allowed: readonly T[],
  fallback: T,
  field: string,
): T {
  const value = String(raw ?? "").trim();
  if (!value) return fallback;
  if ((allowed as readonly string[]).includes(value)) return value as T;
  throw new Error(`Invalid ${field}.`);
}

function parsePositiveInt(
  raw: FormDataEntryValue | null,
  fallback: number,
  min: number,
  max: number,
  field: string,
): number {
  const text = String(raw ?? "").trim();
  const value = text ? Number(text) : fallback;
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`Invalid ${field}.`);
  }
  return value;
}

type PrismaExamQuestionTx = ExamQuestionTxClient & {
  tx: Prisma.TransactionClient;
};

async function runPrismaExamQuestionMutation<TResult>(
  examId: string,
  mutate: (tx: Prisma.TransactionClient) => Promise<TResult>,
): Promise<TResult> {
  return runSerializedExamQuestionMutation<PrismaExamQuestionTx, TResult>(
    (fn, options) =>
      prismadb.$transaction(
        (tx) =>
          fn({
            tx,
            async lockExam(id) {
              const locked = await tx.$queryRaw<Array<{ id: string }>>`
                SELECT "id" FROM "exams" WHERE "id" = ${id} FOR UPDATE
              `;
              if (locked.length === 0) {
                throw new Error("Exam not found.");
              }
            },
            countQuestions(id) {
              return tx.question.count({ where: { examId: id } });
            },
            async updateExamQuestionCount(id, questionCount) {
              await tx.exam.update({ where: { id }, data: { questionCount } });
            },
          }),
        options,
      ),
    examId,
    ({ tx }) => mutate(tx),
  );
}

export async function createExamAction(formData: FormData) {
  const admin = await requireAdmin();
  const slug = requiredText(formData, "slug", 120).toLowerCase();
  if (!slugPattern.test(slug)) {
    throw new Error("Slug must use lowercase letters, numbers, and hyphens.");
  }

  const hskLevelEntry = String(formData.get("hskLevel") ?? "").trim();
  const hskLevel = hskLevelEntry
    ? parsePositiveInt(hskLevelEntry, 1, 1, 6, "hskLevel")
    : null;
  const price = parseNonNegativePrice(formData.get("price"));
  const duration = parsePositiveInt(formData.get("duration"), 30, 1, 600, "duration");
  const examType = parseEnum(
    formData.get("examType"),
    Object.values(ExamType),
    ExamType.HSK_MOCK,
    "examType",
  );

  const exam = await prismadb.exam.create({
    data: {
      categoryId: requiredText(formData, "categoryId", 64),
      title: requiredText(formData, "title", 180),
      slug,
      price,
      duration,
      questionCount: 0,
      subjects: parseSubjects(formData),
      hskLevel,
      examType,
      allowPinyinToggle: formData.get("allowPinyinToggle") === "on",
    },
  });

  await writeAuditLog({
    action: "EXAM_CREATED",
    actor: { id: admin.userId, email: admin.actorEmail },
    outcome: AuditOutcome.SUCCESS,
    resourceId: exam.id,
    resourceType: "Exam",
    source: AuditSource.ADMIN,
    summary: `Created exam ${exam.title}.`,
  });

  revalidatePath("/admin/exams");
  revalidatePath("/hsk-exams");
  redirect(`/admin/exams/${exam.id}/questions`);
}

export async function createQuestionAction(examId: string, formData: FormData) {
  const admin = await requireAdmin();

  const section = parseEnum(
    formData.get("section"),
    Object.values(QuestionSection),
    QuestionSection.READING,
    "section",
  );
  const optionA = requiredText(formData, "optionA", 2000);
  const optionB = requiredText(formData, "optionB", 2000);
  const optionC = optionalText(formData, "optionC", 2_000) ?? "";
  const optionD = optionalText(formData, "optionD", 2_000) ?? "";
  const optionF = optionalText(formData, "optionF", 2_000) ?? "";
  const optionE = optionalText(formData, "optionE", 2_000) ?? "";
  const correctAnswer = parseEnum(
    formData.get("correctAnswer"),
    Object.values(AnswerOption),
    AnswerOption.A,
    "correctAnswer",
  );

  const optionByAnswer: Record<AnswerOption, string> = {
    [AnswerOption.A]: optionA,
    [AnswerOption.B]: optionB,
    [AnswerOption.C]: optionC,
    [AnswerOption.D]: optionD,
    [AnswerOption.E]: optionE,
    [AnswerOption.F]: optionF,
  };
  if (!optionByAnswer[correctAnswer]) {
    throw new Error(`Correct answer option ${correctAnswer} cannot be empty.`);
  }

  const questionText = requiredText(formData, "questionText", 8000);
  const pinyin = optionalText(formData, "pinyin", 2000);
  const englishTranslation = optionalText(formData, "englishTranslation", 2000);
  const audioUrl = optionalText(formData, "audioUrl", 2000);
  if (
    audioUrl &&
    !audioUrl.startsWith("/api/exam-media/") &&
    !/^https:\/\//i.test(audioUrl)
  ) {
    throw new Error("Audio URL must be an https:// URL or /api/exam-media/ path.");
  }
  const explanation = requiredText(formData, "explanation", 8000);

  const question = await runPrismaExamQuestionMutation(examId, (tx) =>
    tx.question.create({
      data: {
        examId,
        section,
        questionText,
        pinyin,
        englishTranslation,
        audioUrl,
        optionA,
        optionB,
        optionC,
        optionD,
        optionE,
        optionF,
        correctAnswer,
        explanation,
      },
    }),
  );

  await writeAuditLog({
    action: "QUESTION_CREATED",
    actor: { id: admin.userId, email: admin.actorEmail },
    outcome: AuditOutcome.SUCCESS,
    resourceId: question.id,
    resourceType: "Question",
    source: AuditSource.ADMIN,
    summary: `Added question to exam ${examId}.`,
  });

  revalidatePath(`/admin/exams/${examId}/questions`);
}

export async function deleteQuestionAction(examId: string, questionId: string) {
  const admin = await requireAdmin();

  await runPrismaExamQuestionMutation(examId, async (tx) => {
    const deleted = await tx.question.deleteMany({
      where: { id: questionId, examId },
    });
    if (deleted.count === 0) {
      throw new Error("Question not found for this exam.");
    }
  });

  await writeAuditLog({
    action: "QUESTION_DELETED",
    actor: { id: admin.userId, email: admin.actorEmail },
    outcome: AuditOutcome.SUCCESS,
    resourceId: questionId,
    resourceType: "Question",
    source: AuditSource.ADMIN,
    summary: `Deleted question ${questionId} from exam ${examId}.`,
  });

  revalidatePath(`/admin/exams/${examId}/questions`);
}

export async function createVocabularyItemAction(formData: FormData) {
  const admin = await requireAdmin();
  const hskLevel = parsePositiveInt(formData.get("hskLevel"), 1, 1, 6, "hskLevel");

  const item = await prismadb.vocabularyItem.create({
    data: {
      hskLevel,
      hanzi: requiredText(formData, "hanzi", 120),
      pinyin: requiredText(formData, "pinyin", 200),
      english: requiredText(formData, "english", 500),
      partOfSpeech: optionalText(formData, "partOfSpeech", 80),
      exampleHanzi: optionalText(formData, "exampleHanzi", 500),
      examplePinyin: optionalText(formData, "examplePinyin", 500),
      exampleEnglish: optionalText(formData, "exampleEnglish", 500),
    },
  });

  await writeAuditLog({
    action: "VOCABULARY_CREATED",
    actor: { id: admin.userId, email: admin.actorEmail },
    outcome: AuditOutcome.SUCCESS,
    resourceId: item.id,
    resourceType: "VocabularyItem",
    source: AuditSource.ADMIN,
    summary: `Created vocabulary item ${item.hanzi}.`,
  });

  revalidatePath("/admin/vocabulary");
  revalidatePath("/vocabulary");
}

export async function deleteVocabularyItemAction(itemId: string) {
  const admin = await requireAdmin();
  if (!await deleteUnreviewedVocabulary(prismadb,itemId)) {
    redirect("/admin/vocabulary?notice=protected");
  }

  await writeAuditLog({
    action: "VOCABULARY_DELETED",
    actor: { id: admin.userId, email: admin.actorEmail },
    outcome: AuditOutcome.SUCCESS,
    resourceId: itemId,
    resourceType: "VocabularyItem",
    source: AuditSource.ADMIN,
    summary: `Deleted vocabulary item ${itemId}.`,
  });

  revalidatePath("/admin/vocabulary");
  revalidatePath("/vocabulary");
}
