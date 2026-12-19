import { quizHistory } from "@/lib/mini-course-quiz-history";
import { randomUUID, randomInt } from "node:crypto";
import { FINAL_QUIZ, PASS_SCORE, miniCourseQuiz } from "@/lib/mini-course-quiz";
import { assertSameOrigin, readBoundedJson, RequestValidationError } from "@/lib/request-safety";
import { mergeCourseStepsAtomic } from "@/lib/course-progress-write";
import { NextResponse } from "next/server";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { getPublishedLessonsBySlug } from "@/lib/published-course-reader";
import type { CourseProgress } from "@/lib/chinese-course-progress";
import { isClerkConfigured, isDatabaseConfigured } from "@/lib/env-flags";
import { prismadb } from "@/lib/prismadb";
import { findMiniCourse, miniCourseProgressSlug } from "@/lib/mini-course-catalog";

class WordBankCapacityError extends Error {}

export const runtime = "nodejs";

export async function GET() {
  if (!isDatabaseConfigured() || !isClerkConfigured()) {
    return NextResponse.json({ error: "Account access is unavailable." }, { status: 503 });
  }

  const userId = await syncCurrentClerkUser();
  if (!userId) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const [rows, savedRows] = await Promise.all([
    prismadb.courseLessonProgress.findMany({
      where: { userId },
      select: { lessonSlug: true, completedSteps: true },
    }),
    prismadb.savedCourseWord.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: { hanzi: true, pinyin: true, meaning: true },
    }),
  ]);

  const progress: CourseProgress = {};
  for (const row of rows) {
    progress[row.lessonSlug] = row.completedSteps;
  }

  return NextResponse.json({
    authenticated: true,
    userId,
    progress,
    savedWords: savedRows,
  });
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    return await saveProgress(request);
  } catch (error) {
    if (error instanceof WordBankCapacityError) return NextResponse.json({code:"WORD_BANK_FULL",error:"Your Word Bank is full. Remove a word before saving another."},{status:409});
    if (error instanceof RequestValidationError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Your progress could not be saved. Please try again." }, { status: 503 });
  }
}

async function saveProgress(request: Request) {
  if (!isDatabaseConfigured() || !isClerkConfigured()) {
    return NextResponse.json({ error: "Account access is unavailable." }, { status: 503 });
  }

  const userId = await syncCurrentClerkUser();
  if (!userId) {
    return NextResponse.json({ synced: false }, { status: 401 });
  }

  const body = (await readBoundedJson(request)) as (
    | { type: "visit"; lessonSlug?: unknown }
    | { type: "step"; lessonSlug?: unknown; stepId?: unknown }
    | { type: "mini-course-stamp"; courseId?: unknown; chapterId?: unknown; answers?: unknown }
    | { type: "mini-course-quiz"; courseId?: unknown; attempt?: unknown; answers?: unknown }
    | { type: "merge"; progress?: unknown }
    | {
        type: "word";
        action?: unknown;
        word?: { hanzi?: unknown; pinyin?: unknown; meaning?: unknown };
      }
    ) & { expectedUserId?: unknown } | null;

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  if (body.expectedUserId !== undefined && body.expectedUserId !== userId) {
    return NextResponse.json({ error: "Sign in to the original account to sync this change." }, { status: 409 });
  }

  if (body.type === "visit") {
    const lesson = typeof body.lessonSlug === "string" ? (await getPublishedLessonsBySlug([body.lessonSlug])).findLesson(body.lessonSlug) : undefined;
    if (!lesson) return NextResponse.json({ error: "Unknown lesson." }, { status: 404 });
    // Record an actual lesson opening without awarding any completion stamps.
    await mergeCourseStepsAtomic(prismadb, userId, lesson.slug, [], true);
    return NextResponse.json({ synced: true });
  }

  if (body.type === "step") {
    if (typeof body.lessonSlug !== "string" || typeof body.stepId !== "string") {
      return NextResponse.json({ error: "Invalid step payload." }, { status: 400 });
    }
    const lesson = (await getPublishedLessonsBySlug([body.lessonSlug])).findLesson(body.lessonSlug);
    if (!lesson || !lesson.steps.some((s) => s.id === body.stepId)) {
      return NextResponse.json({ error: "Unknown lesson or step." }, { status: 404 });
    }

    const nextSteps = await mergeCourseStepsAtomic(prismadb, userId, lesson.slug, [body.stepId], true);

    return NextResponse.json({ synced: true, completedSteps: nextSteps });
  }

  if (body.type === "mini-course-stamp") {
    const { courseId } = body;
    if (typeof courseId !== "string") {
      return NextResponse.json({ error: "Unknown mini-course." }, { status: 400 });
    }
    const chapter = findMiniCourse(courseId)?.find(({ id }) => id === body.chapterId);
    const answers = body.answers;
    if (!chapter || !Array.isArray(answers) || answers.length !== chapter.questions.length ||
        !chapter.questions.every((question, index) => answers[index] === question.answer)) {
      return NextResponse.json({ error: "Answer all chapter questions correctly to collect this stamp." }, { status: 400 });
    }

    const completedSteps = await mergeCourseStepsAtomic(prismadb, userId, miniCourseProgressSlug(courseId), [chapter.id]);
    return NextResponse.json({ synced: true, completedSteps });
  }

  if (body.type === "mini-course-quiz") {
    const quiz = typeof body.courseId === "string" && miniCourseQuiz(body.courseId);
    if (!quiz) return NextResponse.json({ error: "Unknown final quiz." }, { status: 404 });
    const lessonSlug = miniCourseProgressSlug(quiz.course.id);
    const row = await prismadb.courseLessonProgress.findUnique({
      where: { userId_lessonSlug: { userId, lessonSlug } },
      select: { completedSteps: true },
    });
    const completed = row?.completedSteps ?? [];
    if (!quiz.course.chapters.every(chapter => completed.includes(chapter.id))) {
      return NextResponse.json({ error: "Collect every chapter stamp to unlock the final quiz." }, { status: 403 });
    }
    if (body.attempt === undefined && body.answers === undefined) {
      function shuffle<T>(items: T[]) {
        for (let index = items.length - 1; index > 0; index--) {
          const other = randomInt(index + 1);
          [items[index], items[other]] = [items[other], items[index]];
        }
        return items;
      }
      return NextResponse.json({ attempt: randomUUID(), ...quizHistory(completed),
        questions: shuffle(quiz.questions.map(({ id, prompt, audio, options, picture }) => ({ id, prompt, audio, picture, options: shuffle([...options]) }))),
      });
    }
    if (typeof body.attempt !== "string" || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(body.attempt) ||
        !Array.isArray(body.answers) || body.answers.length !== quiz.questions.length) {
      return NextResponse.json({ error: "Answer every question before submitting." }, { status: 400 });
    }
    const answers: unknown[] = body.answers;
    if (!quiz.questions.every(q => typeof answers[q.id] === "string" && q.options.includes(answers[q.id] as string))) {
      return NextResponse.json({ error: "Invalid quiz answers." }, { status: 400 });
    }
    const missed = quiz.questions.filter(q => answers[q.id] !== q.answer);
    const score = quiz.questions.length - missed.length;
    const steps = [`quiz:${body.attempt}:${score}`];
    if (score >= PASS_SCORE) steps.push(FINAL_QUIZ);
    const completedSteps = await mergeCourseStepsAtomic(prismadb, userId, lessonSlug, steps);
    const review = missed.map(({ id, answer, feedback, chapter }) => ({
      id, answer, feedback, chapter, title: quiz.course.chapters.find(item => item.id === chapter)!.title,
    }));
    return NextResponse.json({ score, completedSteps, review, ...quizHistory(completedSteps) });
  }

  if (body.type === "merge") {
    if (!body.progress || typeof body.progress !== "object" || Array.isArray(body.progress)) {
      return NextResponse.json({ error: "Invalid progress map." }, { status: 400 });
    }

    const entries = Object.entries(body.progress as Record<string, unknown>);
    const catalog = await getPublishedLessonsBySlug(entries.map(([slug]) => slug));
    for (const [slug, rawSteps] of entries) {
      const lesson = catalog.findLesson(slug);
      if (!lesson || !Array.isArray(rawSteps)) continue;
      const validIds = new Set(lesson.steps.map((s) => s.id));
      const cleanSteps = rawSteps.filter(
        (id): id is string => typeof id === "string" && validIds.has(id),
      );
      if (cleanSteps.length === 0) continue;

      await mergeCourseStepsAtomic(prismadb, userId, lesson.slug, cleanSteps);
    }

    return NextResponse.json({ synced: true });
  }

  if (body.type === "word") {
    const action = body.action;
    const word = body.word;
    if (
      (action !== "save" && action !== "remove") ||
      !word ||
      typeof word.hanzi !== "string" ||
      !word.hanzi.trim()
    ) {
      return NextResponse.json({ error: "Invalid word payload." }, { status: 400 });
    }

    const hanzi = word.hanzi.trim().slice(0, 32);
    if (action === "remove") {
      await prismadb.savedCourseWord.deleteMany({
        where: { userId, hanzi },
      });
      return NextResponse.json({ synced: true });
    }

    const pinyin = typeof word.pinyin === "string" ? word.pinyin.trim().slice(0, 64) : "";
    const meaning = typeof word.meaning === "string" ? word.meaning.trim().slice(0, 128) : "";

    await prismadb.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`saved-words:${userId}`}))`;
      const existing = await tx.savedCourseWord.findUnique({ where: { userId_hanzi: { userId, hanzi } }, select: { id: true } });
      if (!existing && await tx.savedCourseWord.count({ where: { userId } }) >= 2_000) {
        throw new WordBankCapacityError();
      }
      await tx.savedCourseWord.upsert({
        where: { userId_hanzi: { userId, hanzi } },
        create: { userId, hanzi, pinyin, meaning },
        update: { pinyin, meaning },
      });
    });

    return NextResponse.json({ synced: true });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
